FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund && npm cache clean --force
COPY *.js ./
COPY public/ public/
USER node
ENV PORT=4174 HOST=0.0.0.0
CMD ["node","server.js"]
