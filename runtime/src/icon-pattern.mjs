export const namedIconPattern = /^(?:tabler|lucide|heroicons|bootstrap|simple|xny):[a-z0-9][a-z0-9-]{0,95}(?::(?:outline|filled|brand))?$/;
export const namedIconReference = name => name.split(':');
export const isIconSource = value => /^data:image\/svg\+xml;base64,[A-Za-z0-9+/=]+$/.test(value ?? '');
