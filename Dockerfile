FROM node:22-alpine

WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY server ./server
COPY client ./client
RUN npm ci --prefix client && npm run build
EXPOSE 5051
ENV NODE_ENV=production
CMD ["npm","start"]
