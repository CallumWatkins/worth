mod account_identifiers;
mod accounts;
mod dashboard;
mod institution_identifiers;
mod institutions;
mod labels;
mod snapshot_imports;
mod snapshots;

use super::*;
use crate::db::test_pool;

fn identifier(label: &str, value: &str) -> IdentifierInput {
    IdentifierInput {
        label: label.to_owned(),
        value: value.to_owned(),
    }
}

async fn create_account(pool: &SqlitePool) -> i64 {
    create_account_at(pool, "Bank", "Everyday").await
}

async fn create_account_at(pool: &SqlitePool, institution: &str, name: &str) -> i64 {
    sqlx::query("INSERT INTO institutions (name) VALUES (?) ON CONFLICT(name) DO NOTHING")
        .bind(institution)
        .execute(pool)
        .await
        .unwrap();

    sqlx::query_scalar(
        "INSERT INTO accounts (name, institution_id, type_id, currency_code, account_classification)
         SELECT ?, i.id, t.id, 'GBP', 'asset' FROM institutions i CROSS JOIN account_types t
         WHERE i.name = ? AND t.name = 'current' RETURNING id",
    )
    .bind(name)
    .bind(institution)
    .fetch_one(pool)
    .await
    .unwrap()
}

async fn insert_snapshot(
    pool: &SqlitePool,
    account_id: i64,
    balance_date: NaiveDate,
    balance_minor: i64,
) -> i64 {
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
    .unwrap()
    .last_insert_rowid()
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
