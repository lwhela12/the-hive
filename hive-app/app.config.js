// Keep old bookmarks and native builds independent of the Studio web mount.
module.exports = ({ config }) => process.env.HIVE_STUDIO_BUILD === '1'
  ? { ...config, experiments: { ...config.experiments, baseUrl: '/hive/members' } }
  : config;
