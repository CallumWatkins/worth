use sqlx::{QueryBuilder, Sqlite, SqlitePool};

use crate::contracts::{IdentifierInput, canonicalize_identifier};

pub async fn list(
    pool: &SqlitePool,
    account_id: i64,
) -> Result<Vec<super::rows::AccountIdentifierRow>, sqlx::Error> {
    sqlx::query_as("SELECT account_id, position, label, value, search_value FROM account_identifiers WHERE account_id = ? ORDER BY position")
        .bind(account_id)
        .fetch_all(pool)
        .await
}

pub async fn replace_tx(
    tx: &mut sqlx::Transaction<'_, Sqlite>,
    account_id: i64,
    identifiers: &[IdentifierInput],
) -> Result<(), sqlx::Error> {
    sqlx::query("DELETE FROM account_identifiers WHERE account_id = ?")
        .bind(account_id)
        .execute(&mut **tx)
        .await?;
    if identifiers.is_empty() {
        return Ok(());
    }
    let mut insert = QueryBuilder::<Sqlite>::new(
        "INSERT INTO account_identifiers (account_id, position, label, value, search_value) ",
    );
    insert.push_values(
        identifiers.iter().enumerate(),
        |mut row, (position, identifier)| {
            row.push_bind(account_id)
                .push_bind(position as i64)
                .push_bind(&identifier.label)
                .push_bind(&identifier.value)
                .push_bind(canonicalize_identifier(&identifier.value));
        },
    );
    insert.build().execute(&mut **tx).await?;
    Ok(())
}
