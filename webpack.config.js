const path = require('path');
const fs = require('fs');
const webpack = require('webpack');
const { PNG } = require('pngjs');
const { buildCatalog } = require('./src/modules/gameCorner/Nonogram.ts');

// Build the catalog once, so every client gets the same verified puzzles.
function stickerPuzzles() {
    const directory = path.resolve(__dirname, 'src/assets/images/pokemon');
    const puzzles = buildCatalog(fs.readdirSync(directory), file => PNG.sync.read(fs.readFileSync(path.join(directory, file))));
    return JSON.stringify(puzzles);
}

module.exports = {
    mode: 'development',
    entry: './src/modules/index.ts',
    plugins: [
        new webpack.DefinePlugin({
            STICKER_PUZZLES: webpack.DefinePlugin.runtimeValue(stickerPuzzles, true),
        }),
    ],
    module: {
        rules: [
            {
                test: /\.tsx?$/,
                loader: 'ts-loader',
                exclude: /node_modules/,
                options: {
                    configFile: path.resolve(__dirname, 'src/modules/tsconfig.json'),
                }
            },
        ],
    },
    resolve: {
        extensions: ['.tsx', '.ts'],
    },
    output: {
        filename: 'modules.min.js',
        path: path.resolve(__dirname, 'build'),
    },
};
