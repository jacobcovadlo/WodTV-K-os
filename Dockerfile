FROM node:24-alpine
WORKDIR /app
COPY server.js tv-display.html ./
ENV PORT=8080
EXPOSE 8080
USER node
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/salud || exit 1
CMD ["node", "server.js"]
