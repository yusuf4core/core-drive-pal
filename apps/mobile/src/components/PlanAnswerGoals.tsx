// The goal list in Plan answers (Train settings). No Lose fat under 18, and More energy ticked for an under 18 with Lose
// fat saved (under-18-rules in core). It reads and writes nothing itself: the screen (app/settings/plan-answers.tsx)
// keeps the choice until Rebuild; the development preview (app/dev/under-18.tsx) only shows it. Each goal has its
// one-line description under it, so a member changing goal knows what each one means. Not used in onboarding.
import { t } from "@/lib/i18n";
import type { GOAL_OPTIONS } from "@4core/core/onboarding-flow";
import type { EngineGoal } from "@4core/core/plan-engine";
import { planAnswerGoalOffered, planAnswerGoalShown } from "@4core/core/under-18-rules";
import { ListGroup, ListRow } from "@/ui";

type Props = {
  options: typeof GOAL_OPTIONS;
  goal: EngineGoal | null;
  age: number;
  onPick: (goal: EngineGoal) => void;
};

export function PlanAnswerGoals({ options, goal, age, onPick }: Props) {
  const shown = planAnswerGoalShown(goal, age);
  return (
    <ListGroup title={t("screens:settings.planAnswers.goal")}>
      {options.filter((g) => planAnswerGoalOffered(g.id, age)).map((g) => <ListRow key={g.id} label={g.label} detail={g.desc} detailWhole selected={shown === g.id} onPress={() => onPick(g.id)} />)}
    </ListGroup>
  );
}
