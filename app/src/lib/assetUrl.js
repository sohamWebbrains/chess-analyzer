const versions = import.meta.env.ASSET_VERSIONS;

export const assetUrl = (path) => new URL(`${import.meta.env.BASE_URL}${path}?v=${versions[path]}`, document.baseURI).href;
