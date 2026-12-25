use chrono::NaiveDate;
use garde::Validate;

use super::{AccountSnapshotUpdateInput, AccountSnapshotWriteInput, InstitutionUpsertInput};

#[test]
fn snapshot_writes_reject_one_penny_above_the_balance_limit() {
    let input = AccountSnapshotWriteInput {
        date: date(),
        balance_minor: 100_000_000_000_000,
        overwrite_existing: false,
    };

    assert_validation_message(input.validate(), "Balance is too large");
}

#[test]
fn snapshot_updates_reject_one_penny_below_the_balance_limit() {
    let input = AccountSnapshotUpdateInput {
        date: date(),
        balance_minor: -100_000_000_000_000,
        overwrite_existing: false,
    };

    assert_validation_message(input.validate(), "Balance is too large");
}

#[test]
fn name_lengths_are_counted_as_unicode_scalar_values() {
    let input = InstitutionUpsertInput {
        identifiers: Vec::new(),
        name: "💷".repeat(80),
    };

    assert!(input.validate().is_ok());

    let input = InstitutionUpsertInput {
        identifiers: Vec::new(),
        name: "💷".repeat(81),
    };

    assert_validation_message(
        input.validate(),
        "Institution name must be 80 characters or fewer",
    );
}

fn assert_validation_message(result: Result<(), garde::error::Report>, message: &str) {
    let Err(report) = result else {
        panic!("expected validation error");
    };

    assert!(
        report
            .iter()
            .any(|(_path, error)| error.to_string() == message)
    );
}

fn date() -> NaiveDate {
    NaiveDate::from_ymd_opt(2026, 1, 9).unwrap()
}
