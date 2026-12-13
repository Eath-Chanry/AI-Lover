"use client";

import { Chip } from "@heroui/react";
import { STATUSES, type ProjectStatus } from "@/lib/projects";

export function StatusChip({ status }: { status: ProjectStatus }) {
  const s = STATUSES.find((x) => x.id === status) ?? STATUSES[0];
  return (
    <Chip size="sm" variant="soft" color={s.color}>
      <Chip.Label>{s.label}</Chip.Label>
    </Chip>
  );
}
