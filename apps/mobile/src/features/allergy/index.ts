// Code for the Allergy agent's screens (the Check tab). Owned by the Allergy agent.
//
// Only engine-free pieces are exported here, so importing this file never loads the verdict engine or
// the dictionary. The screens live in ./screens and are loaded lazily by the route files in app/(tabs)/check.
export { LazyScreen } from './LazyScreen'
export { PersonChips, type PersonChipsProps } from './PersonChips'
export { SavedBadge } from './SavedBadge'
export { VERDICT_COLORS, VERDICT_ICON, LINE_COLOR, ALLERGY_COLORS } from './verdictStyle'
