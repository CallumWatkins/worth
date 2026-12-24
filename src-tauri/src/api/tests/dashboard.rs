use super::*;

async fn create_loan(pool: &SqlitePool, existing_account: i64) -> i64 {
    sqlx::query_scalar(
        "INSERT INTO accounts (name, institution_id, type_id, currency_code, account_classification)
         SELECT 'Student loan', institution_id, (SELECT id FROM account_types WHERE name = 'loan'), 'GBP', 'liability'
         FROM accounts WHERE id = ? RETURNING id",
    )
    .bind(existing_account)
    .fetch_one(pool)
    .await
    .unwrap()
}

#[tokio::test]
async fn each_account_carries_its_own_balance_across_gaps_and_the_start_of_the_chart() {
    let pool = test_pool().await;
    let savings = create_account(&pool).await;
    let loan = create_loan(&pool, savings).await;
    insert_snapshot(&pool, savings, date(2026, 2, 28), 10_000).await;
    insert_snapshot(&pool, loan, date(2026, 3, 2), -4_000).await;
    insert_snapshot(&pool, savings, date(2026, 3, 4), 15_000).await;
    insert_snapshot(&pool, loan, date(2026, 3, 5), 0).await;
    insert_snapshot(&pool, savings, date(2026, 3, 31), 90_000).await;

    let chart = dashboard_balance_over_time_with_today(
        &pool,
        BalanceOverTimePeriod::P1M,
        date(2026, 3, 30),
    )
    .await
    .unwrap();

    assert_eq!(chart.len(), 30);
    assert_eq!(chart[0].date, date(2026, 3, 1));
    assert_eq!(
        chart[..5]
            .iter()
            .map(|p| p.balance_minor)
            .collect::<Vec<_>>(),
        [10_000, 6_000, 6_000, 11_000, 15_000]
    );
    assert_eq!(
        (chart[29].date, chart[29].balance_minor),
        (date(2026, 3, 30), 15_000)
    );
}

#[tokio::test]
async fn dashboard_exclusions_apply_to_summary_history_and_account_lifecycle() {
    let pool = test_pool().await;
    let savings = create_account(&pool).await;
    let today = date(2026, 9, 13);
    let loan = create_loan(&pool, savings).await;
    insert_snapshot(&pool, savings, today - Duration::days(40), 10_000).await;
    insert_snapshot(&pool, savings, today, 12_000).await;
    insert_snapshot(&pool, loan, today - Duration::days(80), -90_000).await;
    insert_snapshot(&pool, loan, today, -95_000).await;
    assert!(
        db::account_get_full(&pool, loan)
            .await
            .unwrap()
            .unwrap()
            .include_in_dashboard
    );
    assert_eq!(
        dashboard_get_with_today(&pool, today)
            .await
            .unwrap()
            .total_balance_minor,
        -83_000
    );

    assert!(
        db::account_set_dashboard_inclusion(&pool, loan, false)
            .await
            .unwrap()
    );
    let summary = dashboard_get_with_today(&pool, today).await.unwrap();
    assert_eq!(summary.total_balance_minor, 12_000);
    assert_eq!(summary.total_accounts, 2);
    assert_eq!(summary.active_accounts, 1);
    assert_eq!(summary.active_institutions, 1);
    assert_eq!(summary.monthly_yield_minor, 2_000);
    assert_eq!(summary.change_vs_last_month_pct, Some(20.0));
    assert_eq!(summary.allocation_by_type.len(), 1);
    assert_eq!(summary.allocation_by_type[0].balance_minor, 12_000);
    let history = dashboard_balance_over_time_with_today(&pool, BalanceOverTimePeriod::Max, today)
        .await
        .unwrap();
    assert_eq!(history.first().unwrap().date, today - Duration::days(40));
    assert_eq!(history.first().unwrap().balance_minor, 10_000);
    assert_eq!(history.last().unwrap().balance_minor, 12_000);
    assert!(
        history[..40]
            .iter()
            .all(|point| point.balance_minor == 10_000)
    );
    assert_eq!(db::accounts_list_full(&pool).await.unwrap().len(), 2);
    assert_eq!(
        db::account_get_full(&pool, loan)
            .await
            .unwrap()
            .unwrap()
            .latest_balance_minor,
        Some(-95_000)
    );

    db::account_set_dashboard_inclusion(&pool, savings, false)
        .await
        .unwrap();
    let empty = dashboard_get_with_today(&pool, today).await.unwrap();
    assert_eq!(empty.total_accounts, 2);
    assert_eq!(empty.total_balance_minor, 0);
    assert_eq!(empty.active_accounts, 0);
    assert_eq!(empty.active_institutions, 0);
    assert_eq!(empty.monthly_yield_minor, 0);
    assert!(empty.allocation_by_type.is_empty());
    db::account_set_dashboard_inclusion(&pool, savings, true)
        .await
        .unwrap();
    db::account_delete(&pool, loan).await.unwrap();
    assert!(
        !db::account_set_dashboard_inclusion(&pool, loan, true)
            .await
            .unwrap()
    );
    assert_eq!(
        dashboard_get_with_today(&pool, today)
            .await
            .unwrap()
            .total_balance_minor,
        12_000
    );
    db::account_delete(&pool, savings).await.unwrap();
    assert_eq!(
        dashboard_get_with_today(&pool, today)
            .await
            .unwrap()
            .total_accounts,
        0
    );
}

#[tokio::test]
async fn dashboard_monthly_metrics_follow_balance_direction() {
    let cases = [
        (-523_595, -182_810, 340_785, Some(65.08561006121143)),
        (-1000, -1500, -500, Some(-50.0)),
        (-1000, 500, 1500, Some(150.0)),
        (1000, -500, -1500, Some(-150.0)),
        (1000, 1500, 500, Some(50.0)),
        (-1000, -1000, 0, Some(0.0)),
        (1000, 0, -1000, Some(-100.0)),
        (0, 10_000, 10_000, None),
        (0, -10_000, -10_000, None),
        (0, 0, 0, None),
    ];

    for (starting, ending, expected_yield, expected_pct) in cases {
        let pool = test_pool().await;
        let account_id = create_account(&pool).await;
        let today = date(2026, 9, 13);
        // Carry the starting balance forward to the 30-day boundary.
        insert_snapshot(&pool, account_id, today - Duration::days(40), starting).await;
        insert_snapshot(&pool, account_id, today, ending).await;
        insert_snapshot(&pool, account_id, today + Duration::days(1), 999_999).await;

        let dto = dashboard_get_with_today(&pool, today).await.unwrap();

        assert_eq!(dto.monthly_yield_minor, expected_yield);
        if let Some(expected_pct) = expected_pct {
            let actual_pct = dto.change_vs_last_month_pct.unwrap();
            assert!(
                (actual_pct - expected_pct).abs() < 0.000001,
                "{starting} -> {ending}: got {actual_pct}%, expected {expected_pct}%"
            );
        } else {
            assert_eq!(dto.change_vs_last_month_pct, None, "{starting} -> {ending}");
        }
    }
}
