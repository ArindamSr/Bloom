---
name: bloom-design
description: Review or improve Bloom homepage artwork, My Space scenes, responsive layout, keyboard focus and loading behavior. Use for visual or accessibility changes to the Bloom interface.
---

# Review the generated interface

Trace the view through `personal.html`, `src/studio.js` and the transformations in `build-garden.js`. Keep role and page selection separate. The public build can disable tools that remain available locally.

1. Run `node build-garden.js` and `node tests/browser.js --garden` from the repository root. Use the local fixtures for students, teachers and parents. Verify the active navigation item, 320 px layout, long content and wide layout.
2. For visual changes, inspect the relevant page at phone and desktop sizes. The generated motifs and badges come from `sites/bloom-garden/spaces.js`. Keep background decoration clear of text and honor Minimal and High contrast preferences. Check the header, open details and footer across a long scroll.
3. Reach the journal exercise by keyboard, open with Space, inspect its title and input labels, then close with Escape and verify focus returns to the trigger.
4. Run `node tests/browser.js --loader` for foreground waits, fast paths, reduced motion and offline recovery. Background refreshes should remain quiet. Avoid fake completion percentages.

Report the viewport, role, interaction and evidence. Keep browser assertions separate from human screen-reader or visual verification. Exclude personal screenshots from public commits.
