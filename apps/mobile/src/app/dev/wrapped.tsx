// Development only: 4Core Wrapped with made-up numbers. Open fourcore://dev/wrapped?state=full (or sparse, empty),
// with &age=16, &age=15 or &strava=1 as for fourcore://dev/recap.
import { StoryPreview } from "./recap";

export default function WrappedPreview() {
  return <StoryPreview kind="month" />;
}
