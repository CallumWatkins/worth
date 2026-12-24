mod account_identifiers;
mod accounts;
mod dashboard;
mod institution_identifiers;
mod labels;
mod snapshot_imports;

use super::*;
use crate::db::test_pool;

fn identifier(label: &str, value: &str) -> IdentifierInput {
    IdentifierInput {
        label: label.to_owned(),
        value: value.to_owned(),
    }
}

async fn create_account(pool: &SqlitePool) -> i64 {
    let institution_id = sqlx::query("INSERT INTO institutions (name) VALUES ('Bank')")
        .execute(pool)
        .await
        .unwrap()
        .last_insert_rowid();
    let type_id =
        sqlx::query_scalar::<_, i64>("SELECT id FROM account_types WHERE name = 'current'")
            .fetch_one(pool)
            .await
            .unwrap();

    sqlx::query(
        r"
        INSERT INTO accounts (
            name,
            institution_id,
            type_id,
            currency_code,
            account_classification
        )
        VALUES ('Everyday', ?, ?, 'GBP', 'asset')
        ",
    )
    .bind(institution_id)
    .bind(type_id)
    .execute(pool)
    .await
    .unwrap()
    .last_insert_rowid()
}

async fn insert_snapshot(
    pool: &SqlitePool,
    account_id: i64,
    balance_date: NaiveDate,
    balance_minor: i64,
) {
    sqlx::query(
        r"
        INSERT INTO account_balance_snapshots (account_id, balance_date, balance_minor)
        VALUES (?, ?, ?)
        ",
    )
    .bind(account_id)
    .bind(balance_date)
    .bind(balance_minor)
    .execute(pool)
    .await
    .unwrap();
}

async fn snapshot_balances(pool: &SqlitePool, account_id: i64) -> Vec<(NaiveDate, i64)> {
    db::snapshots_for_account(pool, account_id)
        .await
        .unwrap()
        .into_iter()
        .rev()
        .map(|snapshot| (snapshot.balance_date, snapshot.balance_minor))
        .collect()
}

fn assert_validation_error<T>(result: Result<T, ApiError>, field: &str, message: &str) {
    let Err(ApiError::Validation(issues)) = result else {
        panic!("expected validation error");
    };
    assert_eq!(issues.len(), 1);
    assert_eq!(issues[0].field, field);
    assert_eq!(issues[0].message, message);
}

fn date(year: i32, month: u32, day: u32) -> NaiveDate {
    NaiveDate::from_ymd_opt(year, month, day).unwrap()
}
