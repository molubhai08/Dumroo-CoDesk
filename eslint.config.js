import ts from 'typescript-eslint'
import hooks from 'eslint-plugin-react-hooks'
export default [...ts.configs.recommended,{files:['**/*.ts','**/*.tsx'],plugins:{hooks},rules:{'hooks/rules-of-hooks':'error','@typescript-eslint/no-namespace':'off','@typescript-eslint/no-unused-vars':['error',{argsIgnorePattern:'^_'}]}}]
