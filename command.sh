status=0
(cd packages/nitro-ui-navigation && bun run typecheck) || status=$?
(cd apps/example && bun run typecheck) || status=$?
if grep -q 'function TabBar(' docs/content/docs/navigation/components/tab-navigator.mdx; then
  sed -n '/^## Custom tab bar$/,/^## Props$/p' docs/content/docs/navigation/components/tab-navigator.mdx | sed -n '/^```tsx$/,/^```$/p' | sed '/^```/d' > apps/example/__tests__/reviewDocs.tsx
  echo 'export { TabBar }' >> apps/example/__tests__/reviewDocs.tsx
  (cd apps/example && bun run typecheck) || status=$?
fi
(cd packages/nitro-ui-navigation && bun test --preload ../nitro-ui-renderer/test/setup.ts ./tab-order.test.tsx) || status=$?
core=packages/nitro-ui-navigation/node_modules/@react-navigation/core/src/useNavigationBuilder.tsx; if [ ! -f "$core" ]; then core=node_modules/@react-navigation/core/src/useNavigationBuilder.tsx; fi
if test -f "$core"; then grep -n -E 'getStateForRouteNamesChange|state = nextState|routeNames|setState\(nextState' "$core" | tail -20; fi
exit "$status"