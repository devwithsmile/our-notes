// Public editing is the default. Account administration remains owner-only.
export const publicEditing = () => process.env.PUBLIC_EDITING !== "false";
export const editorFor = (user) =>
  publicEditing() ? { id: user?.id || "public", role: "writer" } : user;
