#!/bin/bash

echo "🔨 Rebuilding frontend with TransferWithAuthorization fix..."
echo ""

cd /Users/rajatsharma/Desktop/Stealth/apps/frontend

echo "📦 Installing dependencies..."
pnpm install

echo ""
echo "🏗️  Building frontend..."
pnpm run build

echo ""
echo "✅ Frontend rebuilt successfully!"
echo ""
echo "📝 Next steps:"
echo "1. Restart your frontend dev server (pnpm run dev)"
echo "2. Hard refresh your browser (Cmd+Shift+R)"
echo "3. Clear browser cache if needed"
echo "4. Test the payment flow again"
