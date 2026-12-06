#[cfg(test)]
mod tests {
    use crate::engine::calculator::{StreakTier, calculate_level, calculate_streak_tier};
    use chrono::{Duration, Utc};

    #[test]
    fn test_calculate_level() {
        assert_eq!(calculate_level(0), 0);
        assert_eq!(calculate_level(15), 0);
        assert_eq!(calculate_level(16), 1);
        assert_eq!(calculate_level(64), 2);
    }

    #[test]
    fn test_calculate_streak_tier() {
        let now = Utc::now();
        assert_eq!(calculate_streak_tier(None), StreakTier::None);

        let active_recently = now - Duration::hours(12);
        assert_eq!(
            calculate_streak_tier(Some(active_recently)),
            StreakTier::Tier1
        );

        let active_two_days_ago = now - Duration::hours(36);
        assert_eq!(
            calculate_streak_tier(Some(active_two_days_ago)),
            StreakTier::Tier2
        );

        let stale = now - Duration::hours(96);
        assert_eq!(calculate_streak_tier(Some(stale)), StreakTier::None);

        let future_clock_skew = now + Duration::hours(2);
        assert_eq!(
            calculate_streak_tier(Some(future_clock_skew)),
            StreakTier::None
        );

        assert!(StreakTier::Tier1.multiplier() > StreakTier::Tier2.multiplier());
    }
}
