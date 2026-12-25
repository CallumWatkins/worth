use super::*;

#[tokio::test]
async fn account_monthly_change_uses_zero_when_no_balance_thirty_days_ago() {
    let pool = test_pool().await;
    let account_id = create_account(&pool).await;
    let today = date(2026, 9, 13);
    insert_snapshot(&pool, account_id, today - Duration::days(10), 1000).await;

    let account = db::account_get_full(&pool, account_id)
        .await
        .unwrap()
        .unwrap();
    let dto = build_account_dtos_with_today(&pool, vec![account], today)
        .await
        .unwrap()
        .pop()
        .unwrap();

    assert_eq!(dto.monthly_change_minor, 1000);
}

#[tokio::test]
async fn account_monthly_change_ignores_future_dated_snapshots() {
    let pool = test_pool().await;
    let account_id = create_account(&pool).await;
    let today = date(2026, 9, 13);
    insert_snapshot(&pool, account_id, today + Duration::days(1), 1000).await;

    let account = db::account_get_full(&pool, account_id)
        .await
        .unwrap()
        .unwrap();
    let dto = build_account_dtos_with_today(&pool, vec![account], today)
        .await
        .unwrap()
        .pop()
        .unwrap();

    assert_eq!(dto.monthly_change_minor, 0);
}
