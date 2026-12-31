export function calculateGoalProgress(goal) {
  if (goal.done) return 100;
  if (goal.type === "binary" || goal.type === "milestone") return 0;

  const current = Number(goal.current) || 0;
  const target = Number(goal.target) || 0;
  if (!target) return 0;

  let progress;
  if (goal.direction === "lower") {
    const start = Number(goal.start) || 0;
    progress = start > target ? (start - current) / (start - target) : 0;
  } else {
    progress = current / target;
  }

  return Math.max(0, Math.min(100, Math.round(progress * 100)));
}

export function calculateGoalXp(goals) {
  return goals.reduce(
    (total, goal) =>
      total + (goal.done ? 100 : Math.floor(calculateGoalProgress(goal) * 0.6)),
    0,
  );
}

export function calculateLevel(xp) {
  return Math.floor(xp / 100) + 1;
}

export function countCompletedGoals(goals) {
  return goals.filter((goal) => goal.done).length;
}
