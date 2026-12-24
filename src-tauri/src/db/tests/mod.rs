mod identifier_search;

use super::*;

pub(crate) async fn test_pool() -> SqlitePool {
    let pool = SqlitePoolOptions::new()
        .max_connections(1)
        .connect_with(
            SqliteConnectOptions::new()
                .filename(":memory:")
                .foreign_keys(true),
        )
        .await
        .expect("connect to in-memory SQLite database");
    sqlx::migrate!("./db/migrations")
        .run(&pool)
        .await
        .expect("run migrations");
    pool
}

#[tokio::test]
async fn search_global_preserves_text_tiebreakers_for_exact_identifier_matches() {
    let pool = test_pool().await;
    sqlx::raw_sql(
        "INSERT INTO institutions (id, name) VALUES (1, 'Test Bank');
         INSERT INTO accounts (id, name, institution_id, type_id, currency_code, account_classification)
         SELECT 1, '1234 1234 1234 Z', 1, id, 'GBP', 'asset' FROM account_types WHERE name = 'current';
         INSERT INTO accounts (id, name, institution_id, type_id, currency_code, account_classification)
         SELECT 2, '1234 A longer account name', 1, id, 'GBP', 'asset' FROM account_types WHERE name = 'current';
         INSERT INTO accounts (id, name, institution_id, type_id, currency_code, account_classification)
         SELECT 3, 'A 1234', 1, id, 'GBP', 'asset' FROM account_types WHERE name = 'current';
         INSERT INTO accounts (id, name, institution_id, type_id, currency_code, account_classification)
         SELECT 4, 'Alphabetically first', 1, id, 'GBP', 'asset' FROM account_types WHERE name = 'current';
         INSERT INTO account_identifiers (account_id, position, label, value, search_value)
         SELECT id, 0, 'Reference', '1234', '1234' FROM accounts;
         INSERT INTO account_identifiers (account_id, position, label, value, search_value)
         VALUES (1, 1, 'Duplicate', '1234', '1234'), (2, 1, 'Partial', 'XX1234', 'xx1234');",
    )
    .execute(&pool)
    .await
    .unwrap();

    let ids: Vec<_> = search_global(&pool, "1234")
        .await
        .unwrap()
        .into_iter()
        .map(|row| match row {
            GlobalSearchRow::Account { id, .. } => id,
            other => panic!("unexpected result: {other:?}"),
        })
        .collect();
    // Phrase presence, position, then FTS relevance beat alphabetical order.
    assert_eq!(ids, [1, 2, 3, 4]);
}

#[tokio::test]
async fn search_global_keeps_distinct_entity_kinds_with_the_same_id() {
    let pool = test_pool().await;
    sqlx::raw_sql(
        "INSERT INTO institutions (id, name) VALUES (1, 'Shared');
         INSERT INTO accounts (id, name, institution_id, type_id, currency_code, account_classification)
         SELECT 1, 'Shared', 1, id, 'GBP', 'asset' FROM account_types WHERE name = 'current';
         INSERT INTO labels (id, name, name_key) VALUES (1, 'Shared', 'shared');
         INSERT INTO account_labels (account_id, label_id) VALUES (1, 1);
         INSERT INTO account_identifiers (account_id, position, label, value, search_value)
         VALUES (1, 0, 'Reference', 'Shared', 'shared');",
    )
    .execute(&pool)
    .await
    .unwrap();

    let results = search_global(&pool, "Shared").await.unwrap();
    assert!(matches!(
        results.as_slice(),
        [
            GlobalSearchRow::Account { id: 1, .. },
            GlobalSearchRow::Institution { id: 1, .. },
            GlobalSearchRow::Label {
                id: 1,
                account_count: 1,
                ..
            }
        ]
    ));
}

#[tokio::test]
async fn app_settings_update_patches_analytics_enabled() {
    let pool = test_pool().await;

    let updated = app_settings_update(
        &pool,
        &AppSettingsMutationInput {
            analytics_enabled: Some(false),
            default_display_currency_code: None,
            display_locale: None,
            theme: None,
        },
    )
    .await
    .expect("update analytics enabled");

    assert!(!updated.analytics_enabled);
}
