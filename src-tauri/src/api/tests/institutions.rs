use super::*;

#[tokio::test]
async fn deletion_removes_exactly_the_accounts_and_snapshots_in_the_preview() {
    let pool = test_pool().await;
    let current = create_account_at(&pool, "Bank", "Everyday").await;
    let empty = create_account_at(&pool, "Bank", "Reserve").await;
    let other = create_account_at(&pool, "Other Bank", "Everyday").await;
    let bank = db::account_get_full(&pool, current)
        .await
        .unwrap()
        .unwrap()
        .institution_id;
    insert_snapshot(&pool, current, date(2026, 1, 1), 500).await;
    insert_snapshot(&pool, current, date(2026, 1, 2), -100).await;
    insert_snapshot(&pool, other, date(2026, 1, 1), 900).await;

    let preview = institution_delete_preview(&pool, bank).await.unwrap();
    assert_eq!(preview.institution.name, "Bank");
    assert_eq!(preview.total_snapshots, 2);
    assert_eq!(
        preview
            .accounts
            .iter()
            .map(|row| (row.id, row.name.as_str(), row.snapshot_count))
            .collect::<Vec<_>>(),
        [(current, "Everyday", 2), (empty, "Reserve", 0)]
    );

    assert!(db::institution_delete(&pool, bank).await.unwrap());
    assert!(db::institution_get(&pool, bank).await.unwrap().is_none());
    let remaining = db::accounts_list_full(&pool).await.unwrap();
    assert_eq!(
        remaining.iter().map(|row| row.id).collect::<Vec<_>>(),
        [other]
    );
    assert!(snapshot_balances(&pool, current).await.is_empty());
    assert_eq!(
        snapshot_balances(&pool, other).await,
        [(date(2026, 1, 1), 900)]
    );
}
