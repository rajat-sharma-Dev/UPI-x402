#!/bin/bash

# Quick script to rebuild frontend with TransferWithAuthorization fix

echo "══════════════════════════════════════════════════════════"
echo "  REBUILDING FRONTEND - TransferWithAuthorization Fix"
echo "══════════════════════════════════════════════════════════"
echo ""

echo "📋 What this script does:"
echo "  1. Kills any running frontend dev servers"
echo "  2. Clears node_modules cache (optional)"
echo "  3. Rebuilds and restarts frontend"
echo ""

read -p "Press Enter to continue..."

echo ""
echo "🔍 Checking for running dev servers..."
# Kill any running vite/dev servers on port 5173
lsof -ti:5173 | xargs kill -9 2>/dev/null || echo "No servers running on port 5173"

echo ""
echo "📂 Navigating to frontend directory..."
cd /Users/rajatsharma/Desktop/Stealth/apps/frontend || exit 1

echo ""
echo "🧹 Clearing build cache (optional)..."
read -p "Clear build cache? (y/N): " clear_cache
if [[ $clear_cache =~ ^[Yy]$ ]]; then
  echo "Removing dist folder..."
  rm -rf dist
  echo "Clearing vite cache..."
  rm -rf node_modules/.vite
fi

echo ""
echo "🔨 Starting frontend dev server..."
echo ""
echo "✅ Once started:"
echo "  1. Open browser to http://localhost:5173"
echo "  2. Hard refresh (Cmd+Shift+R or Ctrl+Shift+F5)"
echo "  3. Clear browser localStorage if needed"
echo "  4. Test payment flow"
echo ""
echo "🔍 Watch console for:"
echo "  ✅ 'Signature created with TransferWithAuthorization'"
echo "  ❌ Should NOT see 'ReceiveWithAuthorization'"
echo ""

npm run dev
