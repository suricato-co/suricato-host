module.exports = {
  env: {
    es2024: true,
    jest: true,
    node: true
  },
  extends: [
    'eslint:recommended',
    'plugin:jest/recommended'
  ],
  ignorePatterns: [
    'node_modules/',
    'coverage/'
  ],
  overrides: [
    {
      files: ['*.cjs'],
      parserOptions: { sourceType: 'script' }
    }
  ],
  parserOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module'
  },
  plugins: [
    'import-helpers',
    'jest',
    'no-empty-first-line',
    'sort-destructure-keys'
  ],
  root: true,
  rules: {
    'array-bracket-spacing': ['error', 'never'],
    'brace-style': 'error',
    'comma-dangle': ['error', 'never'],
    'default-case': 'warn',
    'func-style': ['error', 'expression'],
    'import-helpers/order-imports': [
      'error',
      {
        alphabetize: { ignoreCase: true, order: 'asc' },
        groups: [
          ['module'],
          ['/^@/'],
          ['parent', 'sibling']
        ],
        newlinesBetween: 'always'
      }
    ],
    'indent': [
      'error',
      2,
      {
        'ignoredNodes': ['TemplateLiteral *'],
        'MemberExpression': 1,
        'SwitchCase': 1
      }
    ],
    'key-spacing': ['error', { afterColon: true, beforeColon: false, mode: 'strict' }],
    'no-cond-assign': 'error',
    'no-console': 'error',
    'no-constant-condition': 'error',
    'no-duplicate-imports': ['error'],
    'no-else-return': 'error',
    'no-empty': ['error', { 'allowEmptyCatch': true }],
    'no-empty-first-line/validate': 'error',
    'no-lonely-if': 'warn',
    'no-multi-spaces': 'error',
    'no-multiple-empty-lines': ['error', { 'max': 1 }],
    'no-redeclare': 'error',
    'no-trailing-spaces': ['error', { 'skipBlankLines': true }],
    'no-unused-expressions': ['error', { allowShortCircuit: true, allowTaggedTemplates: true }],
    'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    'object-curly-spacing': ['error', 'always'],
    'padding-line-between-statements': [
      'error',
      { blankLine: 'always', next: '*', prev: '*' },
      { blankLine: 'any', next: 'import', prev: 'import' },
      { blankLine: 'any', next: 'export', prev: 'export' },
      { blankLine: 'any', next: '*', prev: ['case', 'default'] }
    ],
    'quotes': ['error', 'single', { avoidEscape: true }],
    'require-await': 'error',
    'semi': ['error', 'never'],
    'sort-destructure-keys/sort-destructure-keys': [2, { 'caseSensitive': false }],
    'sort-keys': ['warn', 'asc', { caseSensitive: false, natural: true }]
  }
}
