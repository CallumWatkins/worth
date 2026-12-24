use super::*;
use serde_json::json;
use std::assert_matches;

#[tokio::test]
async fn a_snapshot_added_after_preview_cannot_be_overwritten_without_confirmation() {
    let pool = test_pool().await;
    let account = create_account(&pool).await;
    let today = date(2026, 1, 9);
    let csv = csv_input("date,balance\n2026-01-09,2.00\n");
    let options = import_options("overwrite", "include", "keep_last", false);
    let preview = account_snapshot_import_preview_with_today(
        &pool,
        account,
        csv.clone(),
        options.clone(),
        today,
    )
    .await
    .unwrap();
    assert_eq!(preview.rows[0].action, SnapshotImportPreviewAction::Create);

    insert_snapshot(&pool, account, today, 500).await;
    let result =
        account_snapshot_import_commit_with_today(&pool, account, csv, options, today).await;

    assert_validation_error(result, "import", "Confirm overwrite to continue");
    assert_eq!(snapshot_balances(&pool, account).await, [(today, 500)]);
}

#[tokio::test]
async fn confirming_one_previewed_overwrite_does_not_authorise_a_second_one() {
    let pool = test_pool().await;
    let account = create_account(&pool).await;
    let first = date(2026, 1, 8);
    let today = date(2026, 1, 9);
    insert_snapshot(&pool, account, first, 100).await;
    let csv = csv_input("date,balance\n2026-01-08,2.00\n2026-01-09,3.00\n");
    let mut options = import_options("overwrite", "include", "keep_last", false);
    let preview = account_snapshot_import_preview_with_today(
        &pool,
        account,
        csv.clone(),
        options.clone(),
        today,
    )
    .await
    .unwrap();
    assert_eq!(preview.summary.overwrite_count, 1);
    assert_eq!(preview.summary.create_count, 1);
    options.overwrite_existing_confirmed = true;

    // A new snapshot turns the previewed creation into an extra overwrite.
    insert_snapshot(&pool, account, today, 500).await;
    let result =
        account_snapshot_import_commit_with_today(&pool, account, csv, options, today).await;

    assert_eq!(
        snapshot_balances(&pool, account).await,
        [(first, 100), (today, 500)]
    );
    assert_matches!(result, Err(ApiError::Validation(_)));
}

#[tokio::test]
async fn a_failed_import_write_rolls_back_an_earlier_overwrite() {
    let pool = test_pool().await;
    let account = create_account(&pool).await;
    let first = date(2026, 1, 8);
    insert_snapshot(&pool, account, first, 100).await;

    // Fail only after the existing balance has changed inside the transaction.
    sqlx::query(
        "CREATE TRIGGER fail_second_write BEFORE INSERT ON account_balance_snapshots
         WHEN NEW.balance_date = '2026-01-09' AND EXISTS (
             SELECT 1 FROM account_balance_snapshots
             WHERE account_id = NEW.account_id AND balance_date = '2026-01-08' AND balance_minor = 200
         )
         BEGIN SELECT RAISE(ABORT, 'simulated write failure'); END",
    )
    .execute(&pool)
    .await
    .unwrap();

    let result = account_snapshot_import_commit_with_today(
        &pool,
        account,
        csv_input("date,balance\n2026-01-08,2.00\n2026-01-09,3.00\n"),
        import_options("overwrite", "include", "keep_last", true),
        date(2026, 1, 9),
    )
    .await;

    assert_matches!(result, Err(ApiError::Db));
    assert_eq!(snapshot_balances(&pool, account).await, [(first, 100)]);
}

#[tokio::test]
async fn account_snapshot_import_commit_returns_not_found_for_missing_account() {
    let pool = test_pool().await;

    let result = account_snapshot_import_commit_with_today(
        &pool,
        999,
        csv_input("date,balance\n2026-01-09,1.00\n"),
        import_options("overwrite", "include", "keep_last", true),
        date(2026, 1, 9),
    )
    .await;

    assert_matches!(result, Err(ApiError::NotFound));
}

#[tokio::test]
async fn account_snapshot_import_commit_blocks_invalid_preview_without_writes() {
    let pool = test_pool().await;
    let account_id = create_account(&pool).await;

    let result = account_snapshot_import_commit_with_today(
        &pool,
        account_id,
        csv_input("date,balance\nnot-a-date,1.00\n2026-01-09,2.00\n"),
        import_options("overwrite", "include", "keep_last", true),
        date(2026, 1, 9),
    )
    .await;

    assert_validation_error(
        result,
        "import",
        "Fix invalid rows before importing snapshots",
    );
    assert_eq!(
        snapshot_balances(&pool, account_id).await,
        Vec::<(NaiveDate, i64)>::new()
    );
}

#[tokio::test]
async fn account_snapshot_import_commit_requires_overwrite_confirmation() {
    let pool = test_pool().await;
    let account_id = create_account(&pool).await;
    insert_snapshot(&pool, account_id, date(2026, 1, 9), 100).await;

    let result = account_snapshot_import_commit_with_today(
        &pool,
        account_id,
        csv_input("date,balance\n2026-01-09,2.00\n"),
        import_options("overwrite", "include", "keep_last", false),
        date(2026, 1, 9),
    )
    .await;

    assert_validation_error(result, "import", "Confirm overwrite to continue");
    assert_eq!(
        snapshot_balances(&pool, account_id).await,
        vec![(date(2026, 1, 9), 100)]
    );
}

#[tokio::test]
async fn account_snapshot_import_commit_persists_creates_overwrites_and_skips() {
    let pool = test_pool().await;
    let account_id = create_account(&pool).await;
    insert_snapshot(&pool, account_id, date(2026, 1, 8), 100).await;
    insert_snapshot(&pool, account_id, date(2026, 1, 10), 500).await;

    let result = account_snapshot_import_commit_with_today(
        &pool,
        account_id,
        csv_input(
            "date,balance\n2026-01-09,1.00\n2026-01-10,6.00\n2026-01-11,7.00\n2026-01-11,8.00\n",
        ),
        import_options("overwrite", "exclude", "keep_last", true),
        date(2026, 1, 9),
    )
    .await
    .unwrap();

    assert_eq!(result.created_count, 1);
    assert_eq!(result.overwritten_count, 1);
    assert_eq!(result.skipped_count, 2);
    assert_eq!(
        snapshot_balances(&pool, account_id).await,
        vec![
            (date(2026, 1, 8), 100),
            (date(2026, 1, 10), 600),
            (date(2026, 1, 11), 800),
        ]
    );
}

#[tokio::test]
async fn account_snapshot_import_commit_does_not_write_skip_existing_rows() {
    let pool = test_pool().await;
    let account_id = create_account(&pool).await;
    insert_snapshot(&pool, account_id, date(2026, 1, 9), 100).await;

    let result = account_snapshot_import_commit_with_today(
        &pool,
        account_id,
        csv_input("date,balance\n2026-01-09,2.00\n2026-01-10,2.00\n"),
        import_options("skip", "include", "keep_last", false),
        date(2026, 1, 9),
    )
    .await
    .unwrap();

    assert_eq!(result.created_count, 1);
    assert_eq!(result.overwritten_count, 0);
    assert_eq!(result.skipped_count, 1);
    assert_eq!(
        snapshot_balances(&pool, account_id).await,
        vec![(date(2026, 1, 9), 100), (date(2026, 1, 10), 200)]
    );
}

fn csv_input(content: &str) -> SnapshotImportSourceInput {
    serde_json::from_value(json!({
        "kind": "csv",
        "file_name": "snapshots.csv",
        "content": content,
        "has_header_row": true,
    }))
    .unwrap()
}

fn import_options(
    existing_date_policy: &str,
    unchanged_value_policy: &str,
    duplicate_date_policy: &str,
    overwrite_existing_confirmed: bool,
) -> SnapshotImportOptionsInput {
    serde_json::from_value(json!({
        "source": {
            "kind": "csv",
            "date_column": "date",
            "amount_column": "balance",
            "date_format": "yyyy_mm_dd",
            "timestamp_date_policy": "date_as_written",
            "timestamp_missing_timezone_policy": "local",
            "timestamp_missing_timezone": "Europe/London",
            "balance_format": "thousands_comma_decimal_dot",
            "blank_amount_policy": "error",
        },
        "existing_date_policy": existing_date_policy,
        "unchanged_value_policy": unchanged_value_policy,
        "duplicate_date_policy": duplicate_date_policy,
        "overwrite_existing_confirmed": overwrite_existing_confirmed,
    }))
    .unwrap()
}
