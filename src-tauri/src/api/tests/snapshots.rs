use super::*;
use crate::contracts::AccountSnapshotWriteInput;
use std::assert_matches;

#[tokio::test]
async fn unconfirmed_overwrite_blocks_the_entire_batch() {
    let pool = test_pool().await;
    let account = create_account(&pool).await;
    insert_snapshot(&pool, account, date(2026, 1, 2), 500).await;
    let input = AccountSnapshotsCreateInput {
        snapshots: vec![
            AccountSnapshotWriteInput {
                date: date(2026, 1, 1),
                balance_minor: 100,
                overwrite_existing: false,
            },
            AccountSnapshotWriteInput {
                date: date(2026, 1, 2),
                balance_minor: 200,
                overwrite_existing: false,
            },
        ],
    };

    let result = create_account_snapshots(&pool, account, input).await;

    assert_validation_error(
        result,
        "snapshots.1.overwrite_existing",
        "This date already exists. Confirm overwrite to continue",
    );
    assert_eq!(
        snapshot_balances(&pool, account).await,
        [(date(2026, 1, 2), 500)]
    );
}

#[tokio::test]
async fn a_confirmed_batch_creates_new_dates_and_replaces_only_the_conflict() {
    let pool = test_pool().await;
    let account = create_account(&pool).await;
    insert_snapshot(&pool, account, date(2026, 1, 1), 100).await;
    insert_snapshot(&pool, account, date(2026, 1, 2), 200).await;
    let input = AccountSnapshotsCreateInput {
        snapshots: vec![
            AccountSnapshotWriteInput {
                date: date(2026, 1, 2),
                balance_minor: -50,
                overwrite_existing: true,
            },
            AccountSnapshotWriteInput {
                date: date(2026, 1, 3),
                balance_minor: 0,
                overwrite_existing: false,
            },
        ],
    };

    create_account_snapshots(&pool, account, input)
        .await
        .unwrap();

    assert_eq!(
        snapshot_balances(&pool, account).await,
        [
            (date(2026, 1, 1), 100),
            (date(2026, 1, 2), -50),
            (date(2026, 1, 3), 0),
        ]
    );
}

#[tokio::test]
async fn editing_onto_an_existing_date_requires_confirmation_and_preserves_the_edited_snapshot() {
    let pool = test_pool().await;
    let account = create_account(&pool).await;
    let first = date(2026, 1, 1);
    let second = date(2026, 1, 2);
    let edited = insert_snapshot(&pool, account, first, 100).await;
    insert_snapshot(&pool, account, second, 200).await;
    let mut input = AccountSnapshotUpdateInput {
        date: second,
        balance_minor: -350,
        overwrite_existing: false,
    };

    let result = update_account_snapshot(&pool, account, edited, input.clone()).await;
    assert_validation_error(
        result,
        "overwrite_existing",
        "This date already exists. Confirm overwrite to continue",
    );
    assert_eq!(
        snapshot_balances(&pool, account).await,
        [(first, 100), (second, 200)]
    );

    input.overwrite_existing = true;
    update_account_snapshot(&pool, account, edited, input)
        .await
        .unwrap();
    let rows = db::snapshots_for_account(&pool, account).await.unwrap();
    assert_eq!(rows.len(), 1);
    assert_eq!(
        (rows[0].id, rows[0].balance_date, rows[0].balance_minor),
        (edited, second, -350)
    );
}

#[tokio::test]
async fn deleting_selected_snapshots_preserves_unselected_dates_and_other_accounts() {
    let pool = test_pool().await;
    let account = create_account(&pool).await;
    let other = create_account_at(&pool, "Bank", "Reserve").await;
    let first = insert_snapshot(&pool, account, date(2026, 1, 1), 100).await;
    insert_snapshot(&pool, account, date(2026, 1, 2), 200).await;
    let third = insert_snapshot(&pool, account, date(2026, 1, 3), 300).await;
    insert_snapshot(&pool, other, date(2026, 1, 1), 400).await;

    delete_account_snapshots(
        &pool,
        account,
        AccountSnapshotsDeleteInput {
            snapshot_ids: vec![first, third],
        },
    )
    .await
    .unwrap();

    assert_eq!(
        snapshot_balances(&pool, account).await,
        [(date(2026, 1, 2), 200)]
    );
    assert_eq!(
        snapshot_balances(&pool, other).await,
        [(date(2026, 1, 1), 400)]
    );
}

#[tokio::test]
async fn deleting_a_selection_from_two_accounts_rolls_back_every_deletion() {
    let pool = test_pool().await;
    let account = create_account(&pool).await;
    let other = create_account_at(&pool, "Bank", "Reserve").await;
    let day = date(2026, 1, 1);
    let first = insert_snapshot(&pool, account, day, 100).await;
    let second = insert_snapshot(&pool, other, day, 200).await;

    let result = delete_account_snapshots(
        &pool,
        account,
        AccountSnapshotsDeleteInput {
            snapshot_ids: vec![first, second],
        },
    )
    .await;

    assert_matches!(result, Err(ApiError::NotFound));
    assert_eq!(snapshot_balances(&pool, account).await, [(day, 100)]);
    assert_eq!(snapshot_balances(&pool, other).await, [(day, 200)]);
}

#[tokio::test]
async fn signed_balance_limits_round_trip_and_an_out_of_range_edit_preserves_the_balance() {
    let pool = test_pool().await;
    let account = create_account(&pool).await;
    let day = date(2026, 2, 1);
    let input = AccountSnapshotsCreateInput {
        snapshots: vec![AccountSnapshotWriteInput {
            date: day,
            balance_minor: 99_999_999_999_999,
            overwrite_existing: false,
        }],
    };

    create_account_snapshots(&pool, account, input)
        .await
        .unwrap();
    let created = db::snapshots_for_account(&pool, account).await.unwrap();
    assert_eq!(created[0].balance_minor, 99_999_999_999_999);

    let mut edit = AccountSnapshotUpdateInput {
        date: day,
        balance_minor: -99_999_999_999_999,
        overwrite_existing: false,
    };
    update_account_snapshot(&pool, account, created[0].id, edit.clone())
        .await
        .unwrap();
    assert_eq!(
        snapshot_balances(&pool, account).await,
        [(day, -99_999_999_999_999)]
    );

    edit.balance_minor = -100_000_000_000_000;
    let result = update_account_snapshot(&pool, account, created[0].id, edit).await;
    assert_validation_error(result, "balance_minor", "Balance is too large");
    assert_eq!(
        snapshot_balances(&pool, account).await,
        [(day, -99_999_999_999_999)]
    );
}
