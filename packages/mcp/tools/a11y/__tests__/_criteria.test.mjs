/** The vendored WCAG 2.2 criteria and the guardrails that cite them. */
import { CRITERIA, EARL_OUTCOMES, WCAG_EM_STEPS, WCAG_VERSION, check, checkCode, criteriaForLevel, criterion, finish } from "./_a11y.fixture.mjs";

console.log("=== A11y determinism: criteria and guardrails ===\n");

// ── T1: the vendored criteria ──
check("T1 WCAG 2.2 is what we vendored", WCAG_VERSION === "2.2");
check("T1.1 all 86 criteria are present", Object.keys(CRITERIA).length === 86);
check(
  "T1.2 a criterion carries number, title and level",
  (() => {
    const c = criterion("1.4.3");

    return c?.handle === "Contrast (Minimum)" && c.level === "AA" && c.num === "1.4.3";
  })(),
);
check("T1.3 AA includes A, because a claim at AA requires both", criteriaForLevel("AA").length === 55);
check("T1.4 A alone is smaller than AA", criteriaForLevel("A").length === 31);
check("T1.5 EARL outcomes are the five in the schema", EARL_OUTCOMES.join(",") === "passed,failed,cantTell,inapplicable,untested");
check("T1.6 WCAG-EM has its five steps", WCAG_EM_STEPS.length === 5 && WCAG_EM_STEPS[0].step === 1);

// ── T2: guardrails cite the criterion they enforce ──
const html = (body) => checkCode("rule-styleguide-a11y", body, { fileName: "page.html" });
const failed = (report, id) => report.failed.find((f) => f.id === id);

const badImage = '<img src="a.png">';
check("T2 an image with no alt fails", Boolean(failed(html(badImage), "a11y-img-alt")));
check("T2.1 the failure names the criterion", failed(html(badImage), "a11y-img-alt")?.wcag === "1.1.1");
check('T2.2 alt="" is allowed: decorative is a real answer', !failed(html('<img src="a.png" alt="">'), "a11y-img-alt"));

check("T3 a positive tabindex fails", failed(html('<div tabindex="3"></div>'), "a11y-positive-tabindex")?.wcag === "2.4.3");
check("T3.1 tabindex=0 and -1 are fine", !failed(html('<div tabindex="0"></div><div tabindex="-1"></div>'), "a11y-positive-tabindex"));

check("T4 html with no lang fails", failed(html("<html><body></body></html>"), "a11y-html-lang")?.wcag === "3.1.1");
check("T4.1 html with lang passes", !failed(html('<html lang="en"><body></body></html>'), "a11y-html-lang"));

check(
  "T5 outline:none with no replacement fails focus visible",
  failed(checkCode("rule-styleguide-a11y", "button:focus { outline: none; }", { fileName: "a.css" }), "a11y-focus-visible")?.wcag === "2.4.11",
);
check(
  "T5.1 outline:none with a visible replacement passes",
  !failed(
    checkCode("rule-styleguide-a11y", "button:focus { outline: none; box-shadow: 0 0 0 2px blue; }", {
      fileName: "a.css",
    }),
    "a11y-focus-visible",
  ),
);

check("T6 autoplaying media fails audio control", failed(html("<video autoplay></video>"), "a11y-no-autoplay")?.wcag === "1.4.2");
check("T6.1 muted autoplay is allowed", !failed(html("<video autoplay muted></video>"), "a11y-no-autoplay"));

check("T7 an iframe with no title fails", failed(html('<iframe src="x"></iframe>'), "a11y-iframe-title")?.wcag === "4.1.2");
check("T7.1 aria-hidden on a focusable element fails", failed(html('<button aria-hidden="true">Go</button>'), "a11y-aria-hidden-focusable")?.wcag === "4.1.2");

const tsx = (body) => checkCode("rule-styleguide-a11y", body, { fileName: "a.tsx" });

check("T7.2 a div with role=button and no tabindex fails", failed(html('<div role="button">Go</div>'), "a11y-role-button-focusable")?.wcag === "2.1.1");
check("T7.3 role=button with tabindex passes", !failed(html('<div role="button" tabindex="0">Go</div>'), "a11y-role-button-focusable"));
check("T7.4 JSX tabIndex={0} passes", !failed(tsx('<div role="button" tabIndex={0}>Go</div>'), "a11y-role-button-focusable"));
check("T7.5 JSX role={'button'} without tabIndex fails", Boolean(failed(tsx("<span role={'button'}>Go</span>"), "a11y-role-button-focusable")));
check("T7.6 a native button with role=button is not flagged", !failed(html('<button role="button">Go</button>'), "a11y-role-button-focusable"));

check("T7.7 an icon-only button with no name fails", failed(html('<button><svg viewBox="0 0 1 1"></svg></button>'), "a11y-button-name")?.wcag === "4.1.2");
check("T7.8 a button with text passes", !failed(html("<button>Save</button>"), "a11y-button-name"));
check("T7.9 aria-label names the button", !failed(html('<button aria-label="Close"><svg></svg></button>'), "a11y-button-name"));
check("T7.10 JSX aria-label={...} names the button", !failed(tsx("<button aria-label={t('close')}><Icon /></button>"), "a11y-button-name"));
check("T7.11 an expression child counts as text", !failed(tsx("<button>{label}</button>"), "a11y-button-name"));
check("T7.12 an img with alt names the button", !failed(html('<button><img src="x.svg" alt="Search"></button>'), "a11y-button-name"));
check("T7.13 an img with empty alt does not", Boolean(failed(html('<button><img src="x.svg" alt=""></button>'), "a11y-button-name")));
check("T7.14 aria-labelledby names the button", !failed(html('<button aria-labelledby="t"><svg></svg></button>'), "a11y-button-name"));
check("T7.15 an empty aria-label does not name the button", Boolean(failed(html('<button aria-label=""><svg></svg></button>'), "a11y-button-name")));
check("T7.16 a whitespace-only aria-label does not name the button", Boolean(failed(html('<button aria-label="  "><svg></svg></button>'), "a11y-button-name")));
check("T7.17 an empty title does not name the button", Boolean(failed(html("<button title=''><svg></svg></button>"), "a11y-button-name")));
check("T7.18 a JSX empty string literal does not name the button", Boolean(failed(tsx('<button aria-label={""}><Icon /></button>'), "a11y-button-name")));
check("T7.19 a self-closing JSX button with no name fails", Boolean(failed(tsx("<button />"), "a11y-button-name")));
check("T7.20 a self-closing JSX button with aria-label passes", !failed(tsx('<button aria-label="Close" />'), "a11y-button-name"));
check("T7.21 handler source in the opening tag is not visible text", Boolean(failed(tsx("<button onClick={() => save()}><Icon /></button>"), "a11y-button-name")));
check("T7.22 a JSX arrow handler does not hide tabIndex", !failed(tsx('<div role="button" onClick={() => save()} tabIndex={0}>Save</div>'), "a11y-role-button-focusable"));
check("T7.23 a link with href and role=button is already focusable", !failed(html('<a href="/save" role="button">Save</a>'), "a11y-role-button-focusable"));
check("T7.24 an input with role=button is already focusable", !failed(html('<input type="button" role="button" value="Save">'), "a11y-role-button-focusable"));
check("T7.25 a link without href and role=button still fails", Boolean(failed(html('<a role="button">Save</a>'), "a11y-role-button-focusable")));
check("T7.26 an uppercase component with role=button is not a native tag", !failed(tsx('<Widget role="button" />'), "a11y-role-button-focusable"));
check("T7.27 role=button with tabindex=-1 is not Tab reachable", Boolean(failed(html('<div role="button" tabindex="-1">Save</div>'), "a11y-role-button-focusable")));
check("T7.28 a descendant aria-label does not name the button", Boolean(failed(html('<button><span aria-label="Close"></span></button>'), "a11y-button-name")));
check("T7.29 a whitespace entity does not name the button", Boolean(failed(html("<button>&nbsp;</button>"), "a11y-button-name")));

check(
  "T8 the rules do not fire on a JavaScript file",
  checkCode("rule-styleguide-a11y", "const img = 1;", { fileName: "a.js" }).failed.every((f) => !f.id.startsWith("a11y-img")),
);

// ── T3: every a11y guardrail maps to a criterion that exists ──
await import("../../../core/guardrails/__tests__/_install.fixture.mjs");
const { getGuardrails } = await import("../../../core/guardrails/index.js");
const a11yRules = getGuardrails("rule-styleguide-a11y").filter((g) => g.id.startsWith("a11y-") && g.wcag);
check("T9 there are a11y rules with a criterion", a11yRules.length >= 8);
check(
  "T9.1 every cited criterion exists in the vendored data",
  a11yRules.every((g) => criterion(g.wcag)),
);

finish();
