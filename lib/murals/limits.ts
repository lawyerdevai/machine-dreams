/**
 * Input limits for the murals admin generator. The admin form, the API routes
 * and the brief writer all read these, so the form can never accept more than
 * the server (or the other way round). Nothing is ever truncated silently:
 * over-limit input is rejected with the field name and the maximum.
 */

/** Scene (the event that must happen in the picture). */
export const SCENE_MAX = 2000;
/** Cast: name or token ID on one line. */
export const CAST_NAME_MAX = 80;
/** Cast: description for one character. */
export const CAST_DESCRIPTION_MAX = 1000;
/** Cast: all lines together once serialised as "Name: description". */
export const CAST_TOTAL_MAX = 12000;
/** Notes (extra binding requirements in the admin's own words). */
export const NOTES_MAX = 4000;
/** Style (binding style, medium and palette). */
export const STYLE_MAX = 1000;
/** Focus (the moment to build around). */
export const FOCUS_MAX = 500;
/** Source (pasted recap or notes). */
export const SOURCE_MAX = 12000;
/** Caption, on create (generate, import) and on edit (PATCH). */
export const CAPTION_MAX = 600;
