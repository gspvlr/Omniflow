FROM --platform=$BUILDPLATFORM node:24-alpine AS build
WORKDIR /web
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx ng build

FROM nginx:1.27-alpine
ENV API_URL=http://api:8080
ENV NGINX_ENVSUBST_FILTER=API_URL
COPY nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=build /web/dist/web/browser /usr/share/nginx/html
EXPOSE 80
