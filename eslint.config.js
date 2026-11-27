import eslint from '@eslint/js'
import eslintConfigPrettier from 'eslint-config-prettier/flat'
import perfectionist from 'eslint-plugin-perfectionist'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  { ignores: ['dist/', 'node_modules/'] },
  eslint.configs.recommended,
  tseslint.configs.recommended,
  {
    plugins: { perfectionist },
    rules: {
      // Functions are arrow functions, not declarations.
      'func-style': ['error', 'expression'],
      // No function names starting with "handle".
      'id-match': ['error', '^(?!handle[A-Z])'],
      // Sort members alphabetically. Import order is owned by the Prettier plugin.
      'perfectionist/sort-classes': ['error', { order: 'asc', type: 'alphabetical' }],
      'perfectionist/sort-interfaces': ['error', { order: 'asc', type: 'alphabetical' }],
      'perfectionist/sort-named-exports': ['error', { order: 'asc', type: 'alphabetical' }],
      'perfectionist/sort-object-types': ['error', { order: 'asc', type: 'alphabetical' }],
      'perfectionist/sort-objects': ['error', { order: 'asc', type: 'alphabetical' }],
    },
  },
  // Keep last: turns off ESLint rules that clash with Prettier.
  eslintConfigPrettier,
)
