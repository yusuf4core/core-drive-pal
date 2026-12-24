// Android native setup that has no home in a package's own plugin. Colours come in from src/ui/tokens.ts through
// app.config.ts (a colour written here would fail tests/raw-hex.test.ts's rule); words come from the language files.
// - The notification icon: the 4Core mark (modules/session-notification/.../fourcore_session_icon.xml, drawn from
//   apps/site/public/favicon.svg) for every notification, Rest over and pushes included, in the brand purple. Without
//   it Android drew the app icon as a plain circle.
// - Dialogs (Alert.alert, such as the notification primers) follow light and dark, with buttons in the brand purple:
//   before, a white dialog with the system's teal buttons in dark mode.
// - Crash reports: the Sentry Android SDK records no touch breadcrumbs (packages/core/src/crash-report.ts: no
//   breadcrumbs of what was tapped, from JavaScript or the native layer).
// - The Android home-screen widgets: a preview in the widget picker (Android 12 and later), and an update every 30
//   minutes, which puts the widget right after a light or dark switch made while 4Core was not running at all
//   (modules/widget-refresh redraws it straight away while 4Core runs, and at midnight).
const { AndroidConfig, withAndroidManifest, withAndroidStyles, withFinalizedMod } = require("expo/config-plugins");
const fs = require("node:fs");
const path = require("node:path");

const ICON = "@drawable/fourcore_session_icon";
const COLOUR = "@color/fourcore_notification_colour";
const META = {
  "expo.modules.notifications.default_notification_icon": ICON,
  "com.google.firebase.messaging.default_notification_icon": ICON,
  "expo.modules.notifications.default_notification_color": COLOUR,
  "com.google.firebase.messaging.default_notification_color": COLOUR,
};
const SENTRY_TOUCH = "io.sentry.breadcrumbs.user-interaction";
const ALERT_STYLE = "FourCore.AlertDialog";
/** The widgets expo-widgets writes (res/xml/<name>_info.xml), and the preview each gets. */
const WIDGETS = { today_cores_info: "fourcore_widget_preview", today_cores_small_info: "fourcore_widget_preview_small" };
/** Android's shortest update period for a widget: 30 minutes. */
const UPDATE_MS = 30 * 60 * 1000;
const CORES = ["energy", "performance", "hydration", "recovery"];
/** The preview's sample figures: a day under way, as the iPhone gallery shows one. */
const SAMPLE = { energy: 71, performance: 40, hydration: 67, recovery: 77, streak: 12 };

const LANGUAGES = path.join(__dirname, "..", "..", "..", "packages", "core", "languages", "en-GB");

function words() {
  const game = JSON.parse(fs.readFileSync(path.join(LANGUAGES, "game.json"), "utf8"));
  return {
    today: game.homeWidget.today,
    streak: game.celebrations.dayStreak.replace("{{days}}", String(SAMPLE.streak)),
    cores: Object.fromEntries(CORES.map((id) => [id, game.game.cores[id]])),
  };
}

/** A token's hex colour and an opacity (“33” is 20%) to Android's alpha-first form. */
const argb = (hex, alpha = "FF") => `#${alpha}${hex.replace("#", "").toUpperCase()}`;
const escape = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/'/g, "\\'").replace(/"/g, '\\"');

function coloursXml(mode, c) {
  const items = {
    fourcore_notification_colour: c.accent,
    fourcore_alert_accent: c.alertAccent,
    fourcore_widget_bg: c.widget.bg,
    fourcore_widget_text: c.widget.text,
    fourcore_widget_muted: c.widget.muted,
    fourcore_widget_streak: c.widget.streakText,
    ...Object.fromEntries(CORES.map((id) => [`fourcore_widget_${id}`, c.widget.core[id]])),
  };
  const lines = Object.entries(items).map(([name, hex]) => `  <color name="${name}">${argb(hex)}</color>`);
  for (const id of CORES) lines.push(`  <color name="fourcore_widget_${id}_track">${argb(c.widget.core[id], "33")}</color>`);
  return `<?xml version="1.0" encoding="utf-8"?>\n<!-- Written by plugins/with-native-fixes.js from src/ui/tokens.ts (${mode}). -->\n<resources>\n${lines.join("\n")}\n</resources>\n`;
}

function stringsXml(w) {
  const lines = [
    `  <string name="fourcore_widget_preview_today">${escape(w.today)}</string>`,
    `  <string name="fourcore_widget_preview_streak">${escape(w.streak)}</string>`,
    ...CORES.map((id) => `  <string name="fourcore_widget_preview_${id}">${escape(w.cores[id])}</string>`),
    ...CORES.map((id) => `  <string name="fourcore_widget_preview_${id}_pct" formatted="false">${SAMPLE[id]}%</string>`),
  ];
  return `<?xml version="1.0" encoding="utf-8"?>\n<!-- Written by plugins/with-native-fixes.js from packages/core/languages. -->\n<resources>\n${lines.join("\n")}\n</resources>\n`;
}

/** A ring: the Core's colour, faint, as the track, and the fill drawn from the top by the ProgressBar's level. */
const ringXml = (id) => `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
  <item android:id="@android:id/background">
    <shape android:shape="ring" android:innerRadiusRatio="3" android:thicknessRatio="8" android:useLevel="false">
      <solid android:color="@color/fourcore_widget_${id}_track" />
    </shape>
  </item>
  <item android:id="@android:id/progress">
    <rotate android:fromDegrees="270" android:toDegrees="270" android:pivotX="50%" android:pivotY="50%">
      <shape android:shape="ring" android:innerRadiusRatio="3" android:thicknessRatio="8" android:useLevel="true">
        <solid android:color="@color/fourcore_widget_${id}" />
      </shape>
    </rotate>
  </item>
</layer-list>
`;

const BG = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
  <solid android:color="@color/fourcore_widget_bg" />
  <corners android:radius="20dp" />
</shape>
`;

const column = (id) => `    <LinearLayout
      android:layout_width="wrap_content"
      android:layout_height="wrap_content"
      android:orientation="vertical"
      android:gravity="center_horizontal"
      android:paddingStart="5dp"
      android:paddingEnd="5dp">
      <ProgressBar
        style="?android:attr/progressBarStyleHorizontal"
        android:layout_width="32dp"
        android:layout_height="32dp"
        android:indeterminate="false"
        android:max="100"
        android:progress="${SAMPLE[id]}"
        android:progressDrawable="@drawable/fourcore_widget_preview_ring_${id}" />
      <TextView
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:paddingTop="2dp"
        android:maxLines="1"
        android:text="@string/fourcore_widget_preview_${id}_pct"
        android:textColor="@color/fourcore_widget_text"
        android:textSize="14sp"
        android:textStyle="bold" />
      <TextView
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:maxLines="1"
        android:text="@string/fourcore_widget_preview_${id}"
        android:textColor="@color/fourcore_widget_muted"
        android:textSize="12sp" />
    </LinearLayout>`;

/** The 4 x 2 in the picker: “Today”, the streak, and the four rings, as the widget draws them (TodayCoresAndroid.tsx). */
const PREVIEW = `<?xml version="1.0" encoding="utf-8"?>
<!-- The widget picker's preview of the 4 x 2 (Android 12 and later). Written by plugins/with-native-fixes.js. -->
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
  android:layout_width="match_parent"
  android:layout_height="match_parent"
  android:background="@drawable/fourcore_widget_preview_bg"
  android:gravity="center"
  android:orientation="vertical"
  android:padding="8dp">
  <LinearLayout
    android:layout_width="wrap_content"
    android:layout_height="wrap_content"
    android:gravity="center_vertical"
    android:orientation="horizontal">
    <TextView
      android:layout_width="wrap_content"
      android:layout_height="wrap_content"
      android:text="@string/fourcore_widget_preview_today"
      android:textColor="@color/fourcore_widget_text"
      android:textSize="15sp"
      android:textStyle="bold" />
    <TextView
      android:layout_width="wrap_content"
      android:layout_height="wrap_content"
      android:layout_marginStart="12dp"
      android:maxLines="1"
      android:text="@string/fourcore_widget_preview_streak"
      android:textColor="@color/fourcore_widget_streak"
      android:textSize="13sp"
      android:textStyle="bold" />
  </LinearLayout>
  <LinearLayout
    android:layout_width="wrap_content"
    android:layout_height="wrap_content"
    android:gravity="top"
    android:orientation="horizontal"
    android:padding="2dp">
${CORES.map(column).join("\n")}
  </LinearLayout>
</LinearLayout>
`;

const row = (id) => `  <LinearLayout
    android:layout_width="wrap_content"
    android:layout_height="wrap_content"
    android:gravity="center_vertical"
    android:orientation="horizontal"
    android:paddingTop="1dp"
    android:paddingBottom="1dp">
    <ImageView
      android:layout_width="10dp"
      android:layout_height="10dp"
      android:importantForAccessibility="no"
      android:src="@drawable/fourcore_widget_preview_dot_${id}" />
    <TextView
      android:layout_width="wrap_content"
      android:layout_height="wrap_content"
      android:paddingStart="5dp"
      android:paddingEnd="5dp"
      android:maxLines="1"
      android:text="@string/fourcore_widget_preview_${id}_pct"
      android:textColor="@color/fourcore_widget_text"
      android:textSize="15sp"
      android:textStyle="bold" />
    <TextView
      android:layout_width="wrap_content"
      android:layout_height="wrap_content"
      android:maxLines="1"
      android:text="@string/fourcore_widget_preview_${id}"
      android:textColor="@color/fourcore_widget_text"
      android:textSize="12sp" />
  </LinearLayout>`;

/** The 2 x 2 in the picker: a dot, the figure and the name for each Core, then the streak (TodayCoresSmallAndroid). */
const PREVIEW_SMALL = `<?xml version="1.0" encoding="utf-8"?>
<!-- The widget picker's preview of the 2 x 2 (Android 12 and later). Written by plugins/with-native-fixes.js. -->
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
  android:layout_width="match_parent"
  android:layout_height="match_parent"
  android:background="@drawable/fourcore_widget_preview_bg"
  android:gravity="center_vertical"
  android:orientation="vertical"
  android:padding="5dp">
${CORES.map(row).join("\n")}
  <TextView
    android:layout_width="wrap_content"
    android:layout_height="wrap_content"
    android:padding="2dp"
    android:maxLines="1"
    android:text="@string/fourcore_widget_preview_streak"
    android:textColor="@color/fourcore_widget_streak"
    android:textSize="12sp"
    android:textStyle="bold" />
</LinearLayout>
`;

const dotXml = (id) => `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="oval">
  <solid android:color="@color/fourcore_widget_${id}" />
</shape>
`;

function write(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}

/** Adds the preview and the update period to the widget info expo-widgets wrote. */
function patchWidgetInfo(text, layout) {
  const out = text.replace(/\s*android:previewLayout="[^"]*"/, "").replace(/android:updatePeriodMillis="\d+"/, `android:updatePeriodMillis="${UPDATE_MS}"`);
  return out.replace(/(<appwidget-provider[^>]*?xmlns:android="[^"]*")/, `$1\n  android:previewLayout="@layout/${layout}"`);
}

const withNativeFixes = (config, colours) => {
  config = withAndroidManifest(config, (c) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(c.modResults);
    for (const [name, value] of Object.entries(META)) AndroidConfig.Manifest.addMetaDataItemToMainApplication(app, name, value, "resource");
    AndroidConfig.Manifest.addMetaDataItemToMainApplication(app, SENTRY_TOUCH, "false");
    return c;
  });

  config = withAndroidStyles(config, (c) => {
    const theme = AndroidConfig.Styles.getAppThemeGroup();
    for (const name of ["alertDialogTheme", "android:alertDialogTheme"]) {
      c.modResults = AndroidConfig.Styles.assignStylesValue(c.modResults, { add: true, parent: theme, name, value: `@style/${ALERT_STYLE}` });
    }
    // Follows the phone's light or dark, with the buttons in the brand purple (lighter in dark, to read on the dialog).
    const dialog = { name: ALERT_STYLE, parent: "Theme.AppCompat.DayNight.Dialog.Alert" };
    c.modResults = AndroidConfig.Styles.assignStylesValue(c.modResults, { add: true, parent: dialog, name: "colorAccent", value: "@color/fourcore_alert_accent" });
    c.modResults = AndroidConfig.Styles.assignStylesValue(c.modResults, { add: true, parent: dialog, name: "android:colorAccent", value: "@color/fourcore_alert_accent" });
    return c;
  });

  // Last of all, after expo-widgets has written its files.
  config = withFinalizedMod(config, [
    "android",
    async (c) => {
      const res = path.join(c.modRequest.platformProjectRoot, "app", "src", "main", "res");
      write(path.join(res, "values", "fourcore_native_colours.xml"), coloursXml("light", colours.light));
      write(path.join(res, "values-night", "fourcore_native_colours.xml"), coloursXml("dark", colours.dark));
      write(path.join(res, "values", "fourcore_widget_preview_strings.xml"), stringsXml(words()));
      write(path.join(res, "drawable", "fourcore_widget_preview_bg.xml"), BG);
      for (const id of CORES) {
        write(path.join(res, "drawable", `fourcore_widget_preview_ring_${id}.xml`), ringXml(id));
        write(path.join(res, "drawable", `fourcore_widget_preview_dot_${id}.xml`), dotXml(id));
      }
      write(path.join(res, "layout", "fourcore_widget_preview.xml"), PREVIEW);
      write(path.join(res, "layout", "fourcore_widget_preview_small.xml"), PREVIEW_SMALL);
      for (const [info, layout] of Object.entries(WIDGETS)) {
        const file = path.join(res, "xml", `${info}.xml`);
        if (!fs.existsSync(file)) throw new Error(`with-native-fixes: ${info}.xml not found. Did the widget names in app.config.ts change?`);
        fs.writeFileSync(file, patchWidgetInfo(fs.readFileSync(file, "utf8"), layout));
      }
      return c;
    },
  ]);
  return config;
};

module.exports = withNativeFixes;
module.exports.patchWidgetInfo = patchWidgetInfo;
module.exports.META = META;
module.exports.SENTRY_TOUCH = SENTRY_TOUCH;
