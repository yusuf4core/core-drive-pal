// The app's entry. The language is set first, from the phone, so text read when screen files load is already in it.
// The member's saved choice follows once preferences load (LanguageSync in the root layout).
import "./src/lib/language";
// Crash reports start next, so an error while the first screens load is caught (off without EXPO_PUBLIC_SENTRY_DSN).
import "./src/lib/monitoring";
import "expo-router/entry";
