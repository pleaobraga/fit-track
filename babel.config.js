module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    // Lets the generated Drizzle migrations import their `.sql` files as strings.
    plugins: [['inline-import', { extensions: ['.sql'] }]],
  };
};
