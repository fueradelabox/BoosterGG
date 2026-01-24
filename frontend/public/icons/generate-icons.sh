#!/bin/bash
# Script para generar iconos PWA desde el SVG base
# Requiere: librsvg (brew install librsvg) o ImageMagick

SVG_INPUT="icon.svg"
SIZES=(72 96 128 144 152 192 384 512)

echo "🎨 Generando iconos PWA para Booster 2.0..."

# Verificar si existe el SVG
if [ ! -f "$SVG_INPUT" ]; then
    echo "❌ No se encontró $SVG_INPUT"
    exit 1
fi

# Intentar usar rsvg-convert si está disponible
if command -v rsvg-convert &> /dev/null; then
    for size in "${SIZES[@]}"; do
        echo "  📦 Generando icon-${size}x${size}.png..."
        rsvg-convert -w "$size" -h "$size" "$SVG_INPUT" -o "icon-${size}x${size}.png"
    done
    echo "✅ Iconos generados con rsvg-convert"
    
# Alternativa: usar sips (disponible en macOS)
elif command -v sips &> /dev/null; then
    # Primero convertir SVG a PNG base (512x512)
    echo "⚠️  Usando sips (macOS). Para mejor calidad, instala: brew install librsvg"
    
    # sips no soporta SVG directamente, usamos convert si está disponible
    if command -v convert &> /dev/null; then
        for size in "${SIZES[@]}"; do
            echo "  📦 Generando icon-${size}x${size}.png..."
            convert -background none -resize "${size}x${size}" "$SVG_INPUT" "icon-${size}x${size}.png"
        done
        echo "✅ Iconos generados con ImageMagick"
    else
        echo "❌ Necesitas instalar librsvg o ImageMagick:"
        echo "   brew install librsvg"
        echo "   # o"
        echo "   brew install imagemagick"
        exit 1
    fi
else
    echo "❌ No se encontró herramienta de conversión."
    echo "   Instala con: brew install librsvg"
    exit 1
fi

echo ""
echo "📋 Iconos generados:"
ls -la icon-*.png 2>/dev/null || echo "No se generaron iconos"
