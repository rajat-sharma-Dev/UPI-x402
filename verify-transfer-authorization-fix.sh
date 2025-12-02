#!/bin/bash

echo "🔍 Verifying TransferWithAuthorization Implementation"
echo "======================================================"
echo ""

# Check frontend source code
echo "1️⃣ Checking frontend source code..."
if grep -q "TransferWithAuthorization" /Users/rajatsharma/Desktop/Stealth/apps/frontend/src/services/x402-payment.ts; then
    echo "   ✅ Source code uses TransferWithAuthorization"
else
    echo "   ❌ Source code still uses ReceiveWithAuthorization"
    echo "   Fix: Update /apps/frontend/src/services/x402-payment.ts"
    exit 1
fi

# Check if ReceiveWithAuthorization still exists
if grep -q "ReceiveWithAuthorization" /Users/rajatsharma/Desktop/Stealth/apps/frontend/src/services/x402-payment.ts; then
    echo "   ⚠️  WARNING: Source code still contains ReceiveWithAuthorization references"
    echo "   This should be completely replaced with TransferWithAuthorization"
else
    echo "   ✅ No ReceiveWithAuthorization references found (good!)"
fi

echo ""
echo "2️⃣ Checking if frontend needs rebuild..."

# Check if dist exists
if [ -d "/Users/rajatsharma/Desktop/Stealth/apps/frontend/dist" ]; then
    echo "   ℹ️  Build directory exists"
    
    # Check modification times
    SOURCE_TIME=$(stat -f %m /Users/rajatsharma/Desktop/Stealth/apps/frontend/src/services/x402-payment.ts 2>/dev/null || echo "0")
    DIST_TIME=$(stat -f %m /Users/rajatsharma/Desktop/Stealth/apps/frontend/dist 2>/dev/null || echo "0")
    
    if [ "$SOURCE_TIME" -gt "$DIST_TIME" ]; then
        echo "   ⚠️  Source code is newer than build - REBUILD REQUIRED"
        echo ""
        echo "   Run: ./rebuild-frontend.sh"
    else
        echo "   ✅ Build is up to date"
    fi
else
    echo "   ⚠️  No build directory found - BUILD REQUIRED"
    echo ""
    echo "   Run: ./rebuild-frontend.sh"
fi

echo ""
echo "3️⃣ Checking backend x402 service..."

if grep -q "TransferWithAuthorization" /Users/rajatsharma/Desktop/Stealth/apps/backend/src/services/x402/x402-service.ts; then
    echo "   ✅ Backend correctly documents TransferWithAuthorization usage"
else
    echo "   ℹ️  Backend service exists (x402 SDK handles TransferWithAuthorization internally)"
fi

echo ""
echo "4️⃣ Checking x402 SDK..."

if [ -f "/Users/rajatsharma/Desktop/Stealth/node_modules/x402/dist/esm/chunk-3EQVFRKV.mjs" ]; then
    if grep -q "TransferWithAuthorization" /Users/rajatsharma/Desktop/Stealth/node_modules/x402/dist/esm/chunk-3EQVFRKV.mjs; then
        echo "   ✅ x402 SDK uses TransferWithAuthorization (as expected)"
    else
        echo "   ❌ x402 SDK verification failed"
    fi
else
    echo "   ⚠️  x402 SDK not found - run 'pnpm install' in root"
fi

echo ""
echo "======================================================"
echo "📋 SUMMARY"
echo "======================================================"
echo ""
echo "Required Actions:"
echo ""

NEEDS_REBUILD=false

# Check if rebuild needed
if [ -d "/Users/rajatsharma/Desktop/Stealth/apps/frontend/dist" ]; then
    SOURCE_TIME=$(stat -f %m /Users/rajatsharma/Desktop/Stealth/apps/frontend/src/services/x402-payment.ts 2>/dev/null || echo "0")
    DIST_TIME=$(stat -f %m /Users/rajatsharma/Desktop/Stealth/apps/frontend/dist 2>/dev/null || echo "0")
    if [ "$SOURCE_TIME" -gt "$DIST_TIME" ]; then
        NEEDS_REBUILD=true
    fi
else
    NEEDS_REBUILD=true
fi

if [ "$NEEDS_REBUILD" = true ]; then
    echo "⚠️  ACTION REQUIRED: Rebuild Frontend"
    echo "   cd /Users/rajatsharma/Desktop/Stealth"
    echo "   ./rebuild-frontend.sh"
    echo ""
    echo "⚠️  ACTION REQUIRED: Clear Browser Cache"
    echo "   Press Cmd+Shift+R (Mac) or Ctrl+Shift+R (Windows)"
    echo ""
else
    echo "✅ No rebuild required - code is up to date"
    echo ""
    echo "⚠️  REMINDER: Clear Browser Cache"
    echo "   Press Cmd+Shift+R (Mac) or Ctrl+Shift+R (Windows)"
    echo ""
fi

echo "======================================================"
echo ""
echo "After rebuilding and clearing cache, test payment at:"
echo "http://localhost:5173"
echo ""
echo "Expected in browser console:"
echo "  ✅ Signature created with TransferWithAuthorization: 0x..."
echo ""
echo "NOT:"
echo "  ❌ Signature created with ReceiveWithAuthorization: 0x..."
