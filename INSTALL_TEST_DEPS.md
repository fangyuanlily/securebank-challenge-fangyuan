# Installing Test Dependencies

## Issue

If you encounter dependency conflicts when installing test dependencies (React 19 vs React 18 peer dependencies), use one of these solutions:

## Solution 1: Use Legacy Peer Deps (Recommended)

```bash
npm install --legacy-peer-deps
```

This allows npm to ignore peer dependency conflicts and install packages anyway. This is safe for testing dependencies.

## Solution 2: Update package.json scripts

You can also add this to your `package.json` scripts:

```json
{
  "scripts": {
    "test:install": "npm install --legacy-peer-deps"
  }
}
```

## Why This Happens

- The project uses **React 19**
- Some testing libraries (like older versions of `@testing-library/react`) require **React 18** as a peer dependency
- While these libraries often work fine with React 19, npm's dependency resolver is strict about peer dependencies

## Verification

After installation, verify tests can run:

```bash
npm test
```

The tests should run successfully despite the peer dependency warnings.

