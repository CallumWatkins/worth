use super::*;

#[tokio::test]
async fn unknown_days_stay_distinct_from_zero_and_future_snapshots_only_affect_the_latest_balance()
{
    let pool = test_pool().await;
    let account = create_account(&pool).await;
    let today = date(2024, 3, 2);
    insert_snapshot(&pool, account, date(2024, 2, 28), -500).await;
    insert_snapshot(&pool, account, date(2024, 3, 1), 0).await;
    insert_snapshot(&pool, account, date(2024, 3, 3), 250).await;

    let accounts =
        build_account_dtos_with_today(&pool, db::accounts_list_full(&pool).await.unwrap(), today)
            .await
            .unwrap();
    let summary = &accounts[0];
    assert_eq!(summary.latest_balance_minor, 250);
    assert_eq!(
        summary.activity_by_period[&ActivityPeriod::P1W].values,
        [None, None, None, Some(-500), Some(-500), Some(0), Some(0)]
    );

    let chart =
        account_balance_over_time_with_today(&pool, account, BalanceOverTimePeriod::P1M, today)
            .await
            .unwrap();
    assert_eq!(
        chart
            .iter()
            .map(|p| (p.date, p.balance_minor))
            .collect::<Vec<_>>(),
        [
            (date(2024, 2, 28), -500),
            (date(2024, 2, 29), -500),
            (date(2024, 3, 1), 0),
            (date(2024, 3, 2), 0),
        ]
    );
}

#[tokio::test]
async fn history_is_empty_when_every_snapshot_is_in_the_future() {
    let pool = test_pool().await;
    let account = create_account(&pool).await;
    insert_snapshot(&pool, account, date(2026, 1, 1), 500).await;

    let chart = account_balance_over_time_with_today(
        &pool,
        account,
        BalanceOverTimePeriod::Max,
        date(2025, 12, 31),
    )
    .await
    .unwrap();

    assert!(chart.is_empty());
}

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
