import yml from 'eslint-plugin-yml';

// eslint-plugin-yml's presets include objects with no `files`, so scope every one to YAML.
export default [...yml.configs.standard, ...yml.configs.prettier].map((config) => ({
  ...config,
  files: ['**/*.{yml,yaml}'],
}));
