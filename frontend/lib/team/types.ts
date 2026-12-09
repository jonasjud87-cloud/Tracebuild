import type { CommAvailability } from "@/lib/comm/types";

export type TeamProductRef = { productId: string; slug: string; name: string; role: string };

export type TeamPerson = {
  id: string;
  name: string;
  email: string;
  color: string;
  initials: string;
  position: string;
  bio: string;
  availability: CommAvailability;
  isAdmin: boolean;
  lastSeenAt: string | null;
  department: string;
  reportsTo: string | null;
  products: TeamProductRef[];
};

export type TeamProduct = { id: string; slug: string; name: string };

export type TeamData = { people: TeamPerson[]; products: TeamProduct[]; canEdit: boolean; meId: string };
