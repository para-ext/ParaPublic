# Connection card layout — Public Alpha 10.6 / DevLab v0.12.42

Cumulative patch from Alpha 10 / DevLab v0.12.36. Extract over the matching application directory. No save data is included.

The Squad Builder was already using the same card markup as the Power Analyzer, but workspace.css's generic account form-label rule set flex-direction to column, overriding the card layout, and the shared picker limited portraits to 125px (four 30px portraits plus gaps need 129px). The shared card now expressly uses a checkbox / flexible text / right-aligned portraits grid, with no wrapping in the portrait strip. Portraits decrease in size at narrow viewport widths; titles and rewards wrap within the text column only. The same rules cover the Power Analyzer and other account editors. Selection, searching, saved account profiles and connection data are unchanged.

Regression tests validate 58 card records and both four-member Connections, CSS specificity and cache versioning, and verify that the recommender continues producing exactly the same three swaps for the supplied squad under stock defaults. No recommender logic or defaults changed. Real visual QA is pending due to the previously documented Chromium socket restriction.
