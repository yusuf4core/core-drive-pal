import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ExerciseBrowser } from "@/components/fc/ExerciseLibrarySheet";
import { PageHeader, SubScreenHeader, body } from "@/components/fc/ui";
import { pageHead } from "@/lib/fc/head";

export const Route = createFileRoute("/_app/library")({
  head: pageHead("Exercise library", "Browse 150+ exercises by muscle, equipment and type with form cues and muscle maps."),
  component: LibraryScreen,
});

function LibraryScreen() {
  const nav = useNavigate();
  return (
    <div className="fc-page" style={{ background: "var(--fc-bg)" }}>
      <PageHeader title="Exercise library" />
      <div style={body}>
        <div style={{ maxWidth: 960, margin: "0 auto" }}>
          <SubScreenHeader title="150+ exercises" backLabel="Training" onBack={() => void nav({ to: "/train" })} />
          <ExerciseBrowser />
        </div>
      </div>
    </div>
  );
}