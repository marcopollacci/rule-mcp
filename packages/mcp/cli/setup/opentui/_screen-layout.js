/**
 * @module cli/setup/opentui/screen-layout
 *
 * The wizard frame's flex directions, kept out of the renderer so a test can state
 * them.
 *
 * The steps are a column on the left. A row across the top costs the list its
 * height and truncates the rail once the flow has eight steps on an 80-column
 * terminal, so the rail moved into a sidebar and the body kept the whole height.
 */

/** How wide the step sidebar is, in columns. */
export const SIDEBAR_WIDTH = 30;

/**
 * The frame's tree, as flex directions.
 *
 * @param {{ hasSteps?: boolean }} [options]
 * @returns {{ root: string, header: string, main: string, sidebar: string, sidebarWidth: number, rail: string, body: string, footer: string }}
 */
export function frameLayout({ hasSteps = true } = {}) {
  return {
    root: "column",
    header: "row",
    main: "row",
    sidebar: hasSteps ? "column" : "none",
    sidebarWidth: SIDEBAR_WIDTH,
    rail: "column",
    body: "column",
    footer: "row",
  };
}
