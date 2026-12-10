import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import webpack from 'webpack';

const projectRoot = path.dirname(fileURLToPath(import.meta.url));
const envFile = path.join(projectRoot, '.env');
const fileEnv = fs.existsSync(envFile)
  ? Object.fromEntries(fs.readFileSync(envFile, 'utf8').split(/\r?\n/).flatMap((line) => {
    const match = line.match(/^\s*(?:export\s+)?([\w.-]+)\s*=\s*(.*?)\s*$/);
    if (!match || match[1].startsWith('#')) return [];
    const value = match[2].replace(/\s+#.*$/, '').replace(/^(["'])(.*)\1$/, '$2');
    return [[match[1], value]];
  }))
  : {};
const getEnv = (key) => process.env[key] || fileEnv[key] || '';

export default (_env, argv = {}) => {
  const isProductionBuild = argv.mode === 'production';
  return {
  entry: './index.html',
  output: {
    path: path.resolve(projectRoot, 'dist'),
    filename: 'assets/[name].[contenthash:8].js',
    cssFilename: 'assets/[name].[contenthash:8].css',
    htmlFilename: 'index.html',
    publicPath: 'auto',
    clean: true,
  },
  experiments: {
    html: true,
    css: true,
  },
  module: {
    rules: [
      {
        test: /\.jsx?$/i,
        exclude: /node_modules/,
        use: {
          loader: 'babel-loader',
          options: {
            presets: [['@babel/preset-react', { runtime: 'automatic', development: !isProductionBuild }]],
          },
        },
      },
      {
        test: /\.(png|jpe?g|gif|svg|webp)$/i,
        type: 'asset/resource',
      },
    ],
  },
  resolve: {
    extensions: ['.js', '.jsx'],
  },
  plugins: [
    new webpack.DefinePlugin({
      __SUPABASE_URL__: JSON.stringify(getEnv('NEXT_PUBLIC_SUPABASE_URL')),
      __SUPABASE_PUBLISHABLE_KEY__: JSON.stringify(getEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY')),
    }),
  ],
  devServer: {
    host: '0.0.0.0',
    port: 5173,
    hot: true,
    open: false,
    historyApiFallback: true,
  },
  };
};
