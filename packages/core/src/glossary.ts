import { t } from "./i18n.ts";
export type GlossaryCategory = "4core" | "fuel" | "training" | "recovery" | "game";

export type GlossaryEntry = {
  id: string;
  term: string;
  shortTitle?: string | undefined;
  category: GlossaryCategory;
  definition: string;
  why: string;
  example: string;
};

export const GLOSSARY_CATEGORIES: ReadonlyArray<{ id: GlossaryCategory | "all"; label: string }> = [
  { id: "all", get label() { return t("common:glossary.all"); } },
  { id: "4core", get label() { return t("common:glossary.n4core"); } },
  { id: "fuel", get label() { return t("common:glossary.fuel"); } },
  { id: "training", get label() { return t("common:glossary.training"); } },
  { id: "recovery", get label() { return t("common:glossary.recovery"); } },
  { id: "game", get label() { return t("common:glossary.xpSquad"); } },
];

export const GLOSSARY: ReadonlyArray<GlossaryEntry> = [
  /* ---------- 4Core & 4 Cores ---------- */
  {
    id: "four-cores",
    get term() { return t("common:glossary.n4Cores"); },
    category: "4core",
    get definition() { return t("common:glossary.yourFourDailyPillarsEnergy"); },
    get why() { return t("common:glossary.closingAllFourGivesA"); },
    get example() { return t("common:glossary.hitYourMealsFinishYour"); },
  },
  {
    id: "core-energy",
    get term() { return t("common:glossary.energyCore"); },
    category: "4core",
    get definition() { return t("common:glossary.tracksYourDailyCaloriesAnd"); },
    get why() { return t("common:glossary.gettingBothCaloriesAndProtein"); },
    get example() { return t("common:glossary.hitting100OfYourCalorie"); },
  },
  {
    id: "core-performance",
    get term() { return t("common:glossary.performanceCore"); },
    category: "4core",
    get definition() { return t("common:glossary.tracksTodaySPlannedTraining"); },
    get why() { return t("common:glossary.showingUpForBothTraining"); },
    get example() { return t("common:glossary.finishUpperBOnA"); },
  },
  {
    id: "core-hydration",
    get term() { return t("common:glossary.hydrationCore"); },
    category: "4core",
    get definition() { return t("common:glossary.tracksWaterAndFluidIntake"); },
    get why() { return t("common:glossary.evenMildDehydrationSlowsStrength"); },
    get example() { return t("common:glossary.log26LOf"); },
  },
  {
    id: "core-recovery",
    get term() { return t("common:glossary.recoveryCore"); },
    category: "4core",
    get definition() { return t("common:glossary.tracksYourSleepAndDaily"); },
    get why() { return t("common:glossary.muscleAndFitnessGrowWhile"); },
    get example() { return t("common:glossary.atLeast8HoursOf"); },
  },
  {
    id: "points-vs-xp",
    get term() { return t("common:glossary.pointsVsXp"); },
    category: "4core",
    get definition() { return t("common:glossary.pointsComeFromScanning4core"); },
    get why() { return t("common:glossary.n10PtsPerScanPoints"); },
    get example() { return t("common:glossary.scanningACanGives10"); },
  },
  {
    id: "stim-tiers",
    get term() { return t("common:glossary.highLowAndNonStim"); },
    category: "4core",
    get definition() { return t("common:glossary.theThreeCaffeineLevelsAcross"); },
    get why() { return t("common:glossary.pickingTheRightTierMatches"); },
    get example() { return t("common:glossary.chooseNonStimAfter16"); },
  },
  {
    id: "nitrosigine",
    term: "Nitrosigine",
    category: "4core",
    get definition() { return t("common:glossary.aPatentedFormOfArginine"); },
    get why() { return t("common:glossary.includedInThe4coreFormula"); },
    get example() { return t("common:glossary.each500Ml4coreCan"); },
  },

  /* ---------- Fuel ---------- */
  {
    id: "kcal",
    get term() { return t("common:glossary.kcalCalories"); },
    category: "fuel",
    get definition() { return t("common:glossary.aUnitOfFoodEnergy"); },
    get why() { return t("common:glossary.eatingCloseToYourDaily"); },
    get example() { return t("common:glossary.aChickenAndRiceBowl"); },
  },
  {
    id: "macros",
    get term() { return t("common:glossary.terms.macros"); },
    category: "fuel",
    get definition() { return t("common:glossary.shortForMacronutrientsProteinCarbs"); },
    get why() { return t("common:glossary.whereYourCaloriesComeFrom"); },
    get example() { return t("common:glossary.aBalancedDinnerMightHave"); },
  },
  {
    id: "macro-targets",
    get term() { return t("common:glossary.proteinCarbsAndFatTargets"); },
    category: "fuel",
    get definition() { return t("common:glossary.dailyGramGoalsCalculatedFrom"); },
    get why() { return t("common:glossary.proteinRepairsMuscleCarbsPower"); },
    get example() { return t("common:glossary.at84KgBuildingMuscle"); },
  },
  {
    id: "training-vs-rest-targets",
    get term() { return t("common:glossary.trainingDayVsRestDay"); },
    category: "fuel",
    get definition() { return t("common:glossary.higherCaloriesCarbsAndWater"); },
    get why() { return t("common:glossary.matchingFoodToWorkloadFuels"); },
    get example() { return t("common:glossary.trainingDay3390Kcal"); },
  },
  {
    id: "creatine",
    get term() { return t("common:glossary.terms.creatine"); },
    category: "fuel",
    get definition() { return t("common:glossary.aNaturallyOccurringCompoundStored"); },
    get why() { return t("common:glossary.dailyCreatineSupportsStrengthAnd"); },
    get example() { return t("common:glossary.aTypicalAdultDailyIntake"); },
  },
  {
    id: "caffeine-400",
    get term() { return t("common:glossary.n400MgCaffeineGuideline"); },
    category: "fuel",
    get definition() { return t("common:glossary.theWidelyUsedDailyUpper"); },
    get why() { return t("common:glossary.stayingUnder400MgAvoids"); },
    get example() { return t("common:glossary.twoCoffees180MgPlus"); },
  },
  {
    id: "caffeine-cutoff",
    get term() { return t("common:glossary.n1600CaffeineCutOff"); },
    category: "fuel",
    get definition() { return t("common:glossary.aSensibleAfternoonCutOff"); },
    get why() { return t("common:glossary.caffeineStaysInYourSystem"); },
    get example() { return t("common:glossary.trainingAt1800Go"); },
  },

  /* ---------- Training ---------- */
  {
    id: "rpe",
    term: "RPE",
    category: "training",
    get definition() { return t("common:glossary.rateOfPerceivedExertionHow"); },
    get why() { return t("common:glossary.helpsYouPickTheRight"); },
    get example() { return t("common:glossary.rpe8MeansYouHad"); },
  },
  {
    id: "reps",
    get term() { return t("common:glossary.terms.reps"); },
    category: "training",
    get definition() { return t("common:glossary.shortForRepetitionsHowMany"); },
    get why() { return t("common:glossary.repRangesSteerWhetherA"); },
    get example() { return t("common:glossary.squattingTheBarUpAnd"); },
  },
  {
    id: "sets",
    get term() { return t("common:glossary.terms.sets"); },
    category: "training",
    get definition() { return t("common:glossary.aGroupOfConsecutiveReps"); },
    get why() { return t("common:glossary.totalHardSetsPerWeek"); },
    get example() { return t("common:glossary.n3X8Means3"); },
  },
  {
    id: "1rm",
    get term() { return t("common:glossary.n1rmEstimatedMax"); },
    category: "training",
    get definition() { return t("common:glossary.anEstimateOfTheHeaviest"); },
    get why() { return t("common:glossary.letsYouTrackStrengthGains"); },
    get example() { return t("common:glossary.lifting80KgFor8"); },
  },
  {
    id: "pr",
    get term() { return t("common:glossary.prPersonalRecord"); },
    category: "training",
    get definition() { return t("common:glossary.yourBestLoggedPerformanceOn"); },
    get why() { return t("common:glossary.showsThatYourTrainingFood"); },
    get example() { return t("common:glossary.squatting1125KgFor"); },
  },
  {
    id: "volume",
    get term() { return t("common:glossary.terms.volume"); },
    category: "training",
    get definition() { return t("common:glossary.totalWorkDoneInA"); },
    get why() { return t("common:glossary.tracksHowMuchLoadYour"); },
    get example() { return t("common:glossary.n3SetsOf10Reps"); },
  },
  {
    id: "deload",
    get term() { return t("common:glossary.terms.deload"); },
    category: "training",
    get definition() { return t("common:glossary.aPlannedLighterTrainingWeek"); },
    get why() { return t("common:glossary.clearsBuiltUpFatigueSo"); },
    get example() { return t("common:glossary.dropWorkingWeightsBy20"); },
  },
  {
    id: "tempo",
    get term() { return t("common:glossary.terms.tempo"); },
    category: "training",
    get definition() { return t("common:glossary.theSpeedOfEachPhase"); },
    get why() { return t("common:glossary.controlledLoweringBuildsStrengthAnd"); },
    get example() { return t("common:glossary.n311Means3"); },
  },
  {
    id: "progressive-overload",
    get term() { return t("common:glossary.progressiveOverload"); },
    category: "training",
    get definition() { return t("common:glossary.graduallyMakingTrainingSlightlyHarder"); },
    get why() { return t("common:glossary.yourBodyOnlyGetsStronger"); },
    get example() { return t("common:glossary.add25KgTo"); },
  },
  {
    id: "supersets",
    get term() { return t("common:glossary.terms.supersets"); },
    category: "training",
    get definition() { return t("common:glossary.doingTwoExercisesBackTo"); },
    get why() { return t("common:glossary.savesTimeInTheGym"); },
    get example() { return t("common:glossary.aSetOfRowsStraight"); },
  },

  /* ---------- Recovery ---------- */
  {
    id: "readiness",
    get term() { return t("common:glossary.terms.readiness"); },
    category: "recovery",
    get definition() { return t("common:glossary.a0To100Daily"); },
    get why() { return t("common:glossary.tellsYouWhenToPush"); },
    get example() { return t("common:glossary.aScoreOf78Means"); },
  },
  {
    id: "hrv",
    term: "HRV",
    category: "recovery",
    get definition() { return t("common:glossary.heartRateVariabilityTinyShifts"); },
    get why() { return t("common:glossary.higherThanYourNormalUsually"); },
    get example() { return t("common:glossary.ifYourBaselineIs60"); },
  },
  {
    id: "resting-hr",
    get term() { return t("common:glossary.restingHeartRate"); },
    category: "recovery",
    get definition() { return t("common:glossary.yourHeartbeatsPerMinuteWhen"); },
    get why() { return t("common:glossary.aSuddenJumpOf5"); },
    get example() { return t("common:glossary.aRestingHeartRateOf"); },
  },

  /* ---------- Game & Social ---------- */
  {
    id: "xp",
    term: "XP",
    category: "game",
    get definition() { return t("common:glossary.experiencePointsEarnedFromHealthy"); },
    get why() { return t("common:glossary.drivesYourLevelQuestsAnd"); },
    get example() { return t("common:glossary.finishingAWorkoutEarns30"); },
  },
  {
    id: "level",
    get term() { return t("common:glossary.terms.level"); },
    category: "game",
    get definition() { return t("common:glossary.yourLongTermMilestoneRank"); },
    get why() { return t("common:glossary.reflectsSteadyWeeksAndMonths"); },
    get example() { return t("common:glossary.level12EarnsTheContender"); },
  },
  {
    id: "streak",
    get term() { return t("common:glossary.terms.streak"); },
    category: "game",
    get definition() { return t("common:glossary.consecutiveDaysWhereYouShowed"); },
    get why() { return t("common:glossary.consistencyBeatsOccasionalBigDays"); },
    get example() { return t("common:glossary.logAMealWaterA"); },
  },
  {
    id: "streak-freeze",
    get term() { return t("common:glossary.streakFreeze"); },
    category: "game",
    get definition() { return t("common:glossary.aSafetyNetThatProtects"); },
    get why() { return t("common:glossary.lifeHappensAFreezeStops"); },
    get example() { return t("common:glossary.earnOneEvery7Streak"); },
  },
  {
    id: "streak-repair",
    get term() { return t("common:glossary.streakRepair"); },
    category: "game",
    get definition() { return t("common:glossary.aWayToRestoreA"); },
    get why() { return t("common:glossary.givesYouAFairSecond"); },
    get example() { return t("common:glossary.close2CoresTodayWithin"); },
  },
  {
    id: "quests",
    get term() { return t("common:glossary.terms.quests"); },
    category: "game",
    get definition() { return t("common:glossary.threeDailyGoalsAndWeekly"); },
    get why() { return t("common:glossary.breakABigDayInto"); },
    get example() { return t("common:glossary.logBreakfastHitYourWater"); },
  },
  {
    id: "leagues",
    get term() { return t("common:glossary.leaguesAndTiers"); },
    category: "game",
    get definition() { return t("common:glossary.weekly30PersonXpTables"); },
    get why() { return t("common:glossary.resetsMon0000And"); },
    get example() { return t("common:glossary.finish1stInGoldTo"); },
  },
  {
    id: "perfect-day",
    get term() { return t("common:glossary.perfectDay"); },
    category: "game",
    get definition() { return t("common:glossary.aDayWhereYouClose"); },
    get why() { return t("common:glossary.rewardsBalancedDaysWith50"); },
    get example() { return t("common:glossary.hitYourFuelFinishYour"); },
  },
  {
    id: "crew-streak",
    get term() { return t("common:glossary.crewStreak"); },
    category: "game",
    get definition() { return t("common:glossary.aSharedDailyStreakFor"); },
    get why() { return t("common:glossary.atLeastHalfYourCrew"); },
    get example() { return t("common:glossary.inA12PersonCrew"); },
  },
];

const BY_ID = new Map(GLOSSARY.map((item) => [item.id, item]));

export function glossaryById(id: string): GlossaryEntry | undefined {
  return BY_ID.get(id);
}