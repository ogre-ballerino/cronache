// `tipo` values of the entries in `luoghi/` that are groups of people rather than places: the index lists them apart.
const GROUPS = ['culto', 'gilda', 'gruppo di ricerca', 'loggia', 'ordine', 'setta', 'società'];

export const isGroup = (tipo) => GROUPS.includes((tipo ?? '').toLowerCase());
