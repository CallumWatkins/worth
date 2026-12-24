mod common;

#[tokio::test]
async fn identifier_schema_allows_empty_values_and_enforces_constraints() {
    let pool = common::in_memory_pool().await;
    sqlx::migrate!("./db/migrations")
        .run(&pool)
        .await
        .expect("run migrations");
    sqlx::raw_sql(
        "INSERT INTO institutions (id, name) VALUES (1, 'Test Bank');
         INSERT INTO accounts (id, name, institution_id, type_id, currency_code, account_classification)
         SELECT 1, 'Everyday', 1, id, 'GBP', 'asset' FROM account_types WHERE name = 'current';
         INSERT INTO account_identifiers (account_id, position, label, value, search_value)
         VALUES (1, 0, 'Account number', '0012 3456', '00123456');",
    )
    .execute(&pool)
    .await
    .unwrap();
    sqlx::query("INSERT INTO account_identifiers (account_id, position, label, value, search_value) VALUES (1, 1, 'IBAN', '', '')")
        .execute(&pool)
        .await
        .unwrap();
    assert!(
        sqlx::query("UPDATE account_identifiers SET value = ? WHERE position = 1")
            .bind("x".repeat(251))
            .execute(&pool)
            .await
            .is_err()
    );
    assert!(
        sqlx::query("UPDATE account_identifiers SET label = '' WHERE position = 1")
            .execute(&pool)
            .await
            .is_err()
    );
    sqlx::query("DELETE FROM accounts WHERE id = 1")
        .execute(&pool)
        .await
        .unwrap();
    let remaining: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM account_identifiers")
        .fetch_one(&pool)
        .await
        .unwrap();
    assert_eq!(remaining, 0);
}
