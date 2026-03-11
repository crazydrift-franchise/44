FROM node:20-slim
WORKDIR /app
COPY . .
RUN npm install
RUN npm run build
RUN mkdir -p /app/data
ENV PORT=3000
ENV NODE_ENV=production
ENV DATA_DIR=/app/data
EXPOSE 3000
CMD ["node", "server/index.cjs"]
