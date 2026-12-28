/** The roles in an organization, from the most they can do to the least. */
export const ROLES = ["owner", "admin", "editor", "viewer"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_NAMES: Record<Role, string> = { owner: "Owner", admin: "Admin", editor: "Editor", viewer: "Viewer" };

export const ROLE_ABOUT: Record<Role, string> = {
  owner: "Everything, including renaming or deleting the organization and choosing its owners.",
  admin: "Adds and removes people, sets their roles, and deletes any form or removes it from the organization.",
  editor: "Makes, changes and publishes forms.",
  viewer: "Sees the forms and their responses, and exports them.",
};

/**
 * Who can do what in an organization. This is the one place that says so: pages and requests ask can().
 * Whoever made a form can always change and delete it, whatever their role.
 */
const ALLOWED = {
  /** Open the organization's forms, read and export their responses. */
  seeForms: ["owner", "admin", "editor", "viewer"],
  /** Put forms in the organization, change and publish them, and manage their referral codes and viewers. */
  editForms: ["owner", "admin", "editor"],
  /** Delete any form, or remove it from the organization. */
  manageForms: ["owner", "admin"],
  /** Add and remove people, set their roles, and renew the invite link. */
  managePeople: ["owner", "admin"],
  /** Rename or delete the organization. */
  manageOrg: ["owner"],
} as const satisfies Record<string, readonly Role[]>;

export type Action = keyof typeof ALLOWED;

export const can = (role: Role | null | undefined, action: Action) => Boolean(role && (ALLOWED[action] as readonly Role[]).includes(role));

/** The roles this person can give, or take away. Only owners make owners, and only owners change them. */
export const grantable = (role: Role | null | undefined): Role[] => (role === "owner" ? [...ROLES] : can(role, "managePeople") ? ["admin", "editor", "viewer"] : []);

/** A link can be passed on to anyone, so it never gives more than this. */
export const LINK_ROLES = ["viewer", "editor"] as const satisfies readonly Role[];
export type LinkRole = (typeof LINK_ROLES)[number];

/** The roles that can change forms, for queries. */
export const EDITING_ROLES = ALLOWED.editForms;
