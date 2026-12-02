# One-off generator for the two token files that share a structure: the project starter and the
# Quiet chrome. After this, tokens.json is the source and is edited by hand.
import json, sys

def dim(v): return {"$value": v}
def typ(size, line, weight, tracking, d):
    return {"$description": d, "size": {"$type": "dimension", "$value": f"{size}px"}, "line": {"$type": "dimension", "$value": f"{line}px"},
            "weight": {"$type": "fontWeight", "$value": weight}, "tracking": {"$type": "dimension", "$value": tracking}}

def build(kind):
    tool = kind == "chrome"
    light = {
        "bg": "#ebebe8" if tool else "#f6f6f4", "surface": "#ffffff", "surface-2": "#f3f3f1" if tool else "#ebebe7",
        "line": "#e2e2de", "line-strong": "#80807a", "ink": "#1b1b1a", "ink-2": "#4c4c48", "ink-3": "#62625d",
        "accent": "#2f5bff", "on-accent": "#ffffff", "accent-ink": "#2448d8", "danger": "#c4291f", "on-danger": "#ffffff",
        "danger-ink": "#b3261e", "success-ink": "#1b6e3f", "warning-ink": "#8a5200", "focus": "#2f5bff",
    }
    dark = {
        "bg": "#121212" if tool else "#131313", "surface": "#1c1c1b", "surface-2": "#262625",
        "line": "#2f2f2d", "line-strong": "#75756f", "ink": "#eeeeeb", "ink-2": "#b9b9b3", "ink-3": "#9a9a94",
        "accent": "#7c9cff", "on-accent": "#0b0b0b", "accent-ink": "#8eaaff", "danger": "#ff8a80", "on-danger": "#1a0706",
        "danger-ink": "#ff9c93", "success-ink": "#66d395", "warning-ink": "#eab456", "focus": "#8eaaff",
    }
    extra_light, extra_dark = {}, {}
    if tool:
        extra_light = {"board-dot": ("#cfcfc9", "decor", None, "Dots on the board."),
                       "agent": ("#6a35dc", "fill", "on-agent", "The agent: its avatar, its pins, its fixes."),
                       "on-agent": ("#ffffff", "on", "agent", "Text on agent."),
                       "agent-ink": ("#5b2bc4", "text", None, "The agent's name and status as text."),
                       "agent-tint": ("#f1ecfd", "surface", None, "An agent reply's background."),
                       "accent-tint": ("#e9eeff", "surface", None, "Selected rows, hovered artboards."),
                       "scrim": ("#00000047", "decor", None, "Behind a modal: dims the board."),
                       "mock-fill": ("#d6d6d0", "decor", None, "Placeholder content inside mock artboards."),
                       "mock-brand": ("#d9480f", "decor", None, "A stand-in project's brand colour.")}
        extra_dark = {"board-dot": ("#2a2a28",), "agent": ("#b394ff",), "on-agent": ("#0f0a1a",), "agent-ink": ("#c3a9ff",),
                      "agent-tint": ("#251f33",), "accent-tint": ("#1d2540",), "scrim": ("#0000008c",), "mock-fill": ("#3a3a37",), "mock-brand": ("#ff7a45",)}

    def theme(base, extra, extra_meta):
        color = {k: {"$value": v} for k, v in base.items()}
        for k, v in extra.items():
            meta = extra_meta[k]
            entry = {"$value": v[0]}
            ext = {"role": meta[1]}
            if meta[2]: ext["pair"] = meta[2]
            entry["$extensions"] = {"pinup": ext}
            if meta[3]: entry["$description"] = meta[3]
            color[k] = entry
        return {"color": {"$type": "color", **color}}

    meta = {k: v for k, v in extra_light.items()}
    t = {
        "$description": ("Pinup's own interface (Quiet): the canvas chrome. Same contract as every project's tokens.json." if tool else
                          "Design tokens (W3C DTCG). The single source of every colour, size, space, radius, shadow and duration. Follows the Pinup token contract: see `pinup agents`."),
        "font": {"family": {"$type": "fontFamily",
            "sans": {"$value": ["ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "sans-serif"], "$description": "Interface text. Replace with the project's typeface."},
            "mono": {"$value": ["ui-monospace", "SF Mono", "Menlo", "monospace"], "$description": "Code, paths, ids, numbers in tables."}}},
        "type": ({
            "caption": typ(12, 16, 500, "0.01em", "Timestamps, sizes, meta. The floor: nothing smaller."),
            "body": typ(13, 20, 400, "0em", "Most chrome text."),
            "label": typ(13, 16, 600, "0em", "Buttons, tabs, field labels: one line."),
            "heading": typ(15, 20, 650, "-0.005em", "Panel titles, board titles."),
            "title": typ(20, 26, 700, "-0.01em", "Board names on the canvas."),
            "display": typ(32, 38, 750, "-0.02em", "Group names on the canvas, read zoomed out."),
        } if tool else {
            "caption": typ(13, 18, 500, "0.01em", "Meta: timestamps, counts, helper text."),
            "body": typ(16, 24, 400, "0em", "Reading text. Never smaller on the web."),
            "label": typ(15, 20, 600, "0em", "Buttons, tabs, field labels: one line."),
            "heading": typ(18, 24, 650, "-0.005em", "Card and section headings."),
            "title": typ(24, 30, 700, "-0.01em", "Screen titles: one per screen."),
            "display": typ(40, 46, 750, "-0.02em", "Hero and marketing headlines only."),
        }),
        "space": {"$type": "dimension", "$description": "A 4px grid. Gaps between related things are smaller than gaps between groups.",
                  **{k: {"$value": f"{int(k)*4}px"} for k in ["1","2","3","4","5","6","8","10","12","16"]}},
        "radius": {"$type": "dimension", "$description": "Nested corners: inner radius = outer radius minus the padding between them.",
                   "sm": {"$value": "4px", "$description": "Badges, chips, small controls inside panels."},
                   "md": {"$value": "8px", "$description": "Buttons, inputs, list rows."},
                   "lg": {"$value": "12px", "$description": "Panels, popovers, cards."},
                   "full": {"$value": "9999px", "$description": "Pills and avatars."}},
        "size": {"$type": "dimension",
                 "control-sm": {"$value": "24px", "$description": "Dense controls. Still a 24px target (WCAG 2.5.8)."},
                 "control": {"$value": "32px" if tool else "40px", "$description": "Default control height."},
                 "control-lg": {"$value": "40px" if tool else "48px", "$description": "Prominent controls."},
                 "target": {"$value": "44px", "$description": "Minimum touch target on touch screens."}},
        "shadow": {"$type": "shadow",
                   "sm": {"$value": [{"offsetX": "0px", "offsetY": "1px", "blur": "2px", "spread": "0px", "color": "#0000000f"}], "$description": "Resting: barely lifted."},
                   "md": {"$value": [{"offsetX": "0px", "offsetY": "1px", "blur": "2px", "spread": "0px", "color": "#0000000f"}, {"offsetX": "0px", "offsetY": "8px", "blur": "24px", "spread": "0px", "color": "#00000017"}], "$description": "Floating panels."},
                   "lg": {"$value": [{"offsetX": "0px", "offsetY": "2px", "blur": "4px", "spread": "0px", "color": "#00000014"}, {"offsetX": "0px", "offsetY": "24px", "blur": "64px", "spread": "0px", "color": "#00000033"}], "$description": "Modals and the command bar."}},
        "motion": {
            "duration": {"$type": "duration", "fast": {"$value": "120ms", "$description": "Hover, press."}, "base": {"$value": "180ms", "$description": "Opening popovers, toggles."}, "slow": {"$value": "260ms", "$description": "Panels, page-sized moves. Nothing slower."}},
            "easing": {"$type": "cubicBezier", "standard": {"$value": [0.2, 0, 0, 1]}, "enter": {"$value": [0, 0, 0, 1]}, "exit": {"$value": [0.3, 0, 1, 1]}}},
        "theme": {"light": theme(light, extra_light, meta), "dark": theme(dark, {k: (v[0],) for k, v in extra_dark.items()}, meta)},
    }
    return t

out = sys.argv[1]
kind = sys.argv[2]
json.dump(build(kind), open(out, "w"), indent=2)
open(out, "a").write("\n")
