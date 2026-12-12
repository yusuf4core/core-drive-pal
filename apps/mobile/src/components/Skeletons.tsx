// Placeholders in the shape of the content each screen loads, so it lands without the layout jumping.
import { View } from "react-native";
import { Bone, radius, Skeleton, SkeletonCard, space, useColours } from "@/ui";

/** Next up on Today: a label, the session icon and two lines. */
export function NextUpSkeleton() {
  return (
    <Skeleton>
      <SkeletonCard>
        <Bone width={80} height={14} />
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
          <Bone width={48} height={48} radius={24} />
          <View style={{ flex: 1, gap: space.sm }}>
            <Bone width="60%" height={22} />
            <Bone width="40%" height={14} />
          </View>
        </View>
        <Bone height={52} radius={radius.pill} />
      </SkeletonCard>
    </Skeleton>
  );
}

/** A meal on Fuel: its name and total, then two food rows. */
export function MealsSkeleton() {
  return (
    <Skeleton>
      {[0, 1].map((i) => (
        <SkeletonCard key={i}>
          <Bone width="40%" height={22} />
          <Bone width="30%" height={14} />
          <Bone height={64} radius={radius.inner} />
          <Bone height={64} radius={radius.inner} />
        </SkeletonCard>
      ))}
    </Skeleton>
  );
}

/** A Squad post: avatar and name, the title, the stats and the like row. */
export function FeedSkeleton() {
  return (
    <Skeleton>
      {[0, 1].map((i) => (
        <SkeletonCard key={i}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
            <Bone width={40} height={40} radius={20} />
            <View style={{ flex: 1, gap: space.xs }}>
              <Bone width="45%" height={16} />
              <Bone width="25%" height={12} />
            </View>
          </View>
          <Bone width="70%" height={22} />
          <View style={{ flexDirection: "row", gap: space.md }}>
            <Bone width="30%" height={40} />
            <Bone width="30%" height={40} />
            <Bone width="30%" height={40} />
          </View>
          <Bone height={48} radius={radius.pill} />
        </SkeletonCard>
      ))}
    </Skeleton>
  );
}

/** The league table: one row per member, rank, avatar, name and XP. */
export function LeagueSkeleton({ rows = 6 }: { rows?: number }) {
  const c = useColours();
  return (
    <Skeleton>
      <SkeletonCard style={{ gap: 0, paddingVertical: space.sm }}>
        {Array.from({ length: rows }, (_, i) => (
          <View
            key={i}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: space.md,
              paddingVertical: space.md,
              borderTopWidth: i ? 1 : 0,
              borderTopColor: c.border,
            }}
          >
            <Bone width={20} height={16} />
            <Bone width={36} height={36} radius={18} />
            <Bone width="40%" height={16} style={{ flexGrow: 1 }} />
            <Bone width={56} height={16} />
          </View>
        ))}
      </SkeletonCard>
    </Skeleton>
  );
}

/** Profile: the account rows and the level card. */
export function ProfileSkeleton() {
  return (
    <Skeleton>
      <Bone width={90} height={16} />
      <SkeletonCard>
        <Bone width="30%" height={16} />
        <Bone width="45%" height={20} />
        <Bone width="30%" height={16} />
        <Bone width="55%" height={20} />
      </SkeletonCard>
      <Bone width={140} height={16} />
      <SkeletonCard>
        <Bone width="50%" height={22} />
        <Bone width="35%" height={16} />
        <Bone height={8} radius={4} />
      </SkeletonCard>
    </Skeleton>
  );
}
