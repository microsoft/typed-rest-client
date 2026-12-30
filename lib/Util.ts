// Copyright (c) Microsoft. All rights reserved.
// Licensed under the MIT license. See LICENSE file in the project root for full license information.

import * as qs from 'qs';
import zlib = require('zlib');
import { IRequestQueryParams, IHttpClientResponse } from './Interfaces';

/**
 * creates an url from a request url and optional base url (http://server:8080)
 * @param {string} resource - a fully qualified url or relative path
 * @param {string} baseUrl - an optional baseUrl (http://server:8080)
 * @param {IRequestOptions} options - an optional options object, could include QueryParameters e.g.
 * @return {string} - resultant url
 */
export function getUrl(resource: string, baseUrl?: string, queryParams?: IRequestQueryParams): string  {
    let requestUrl = '';

    if (!baseUrl) {
        requestUrl = resource;
    }
    else if (!resource) {
        requestUrl = baseUrl;
    }
    else {
        const effectiveBase: URL = new URL(baseUrl);

        // Ensure the base path is treated as a directory so relative resource paths
        // append to it without corrupting any existing query string or fragment.
        if (!effectiveBase.pathname.endsWith('/')) {
            effectiveBase.pathname += '/';
        }

        const resultantUrl: URL = new URL(resource, effectiveBase.href);

        if (!resultantUrl.pathname.endsWith('/') && resource.endsWith('/')) {
            resultantUrl.pathname += '/';
        }

        requestUrl = resultantUrl.href;
    }

    return queryParams ?
        getUrlWithParsedQueryParams(requestUrl, queryParams):
        requestUrl;
}

/**
 *
 * @param {string} requestUrl
 * @param {IRequestQueryParams} queryParams
 * @return {string} - Request's URL with Query Parameters appended/parsed.
 */
function getUrlWithParsedQueryParams(requestUrl: string, queryParams: IRequestQueryParams): string {
    const fragmentIndex: number = requestUrl.indexOf('#');
    const fragment: string = fragmentIndex < 0 ? '' : requestUrl.substring(fragmentIndex);
    const url: string = (fragmentIndex < 0 ? requestUrl : requestUrl.substring(0, fragmentIndex))
        .replace(/[?&]$/, ''); // Clean any extra end-of-string "?" or "&" character
    const options = buildParamsStringifyOptions(queryParams);
    let parsedQueryParams: string = qs.stringify(queryParams.params, options);

    if (parsedQueryParams && url.indexOf('?') >= 0) {
        parsedQueryParams = options.delimiter + parsedQueryParams.substring(1);
    }

    return `${url}${parsedQueryParams}${fragment}`;
}

/**
 * Build options for QueryParams Stringifying.
 *
 * @param {IRequestQueryParams} queryParams
 * @return {object}
 */
function buildParamsStringifyOptions(queryParams: IRequestQueryParams): any  {
    let options: any = {
        addQueryPrefix: true,
        delimiter: (queryParams.options || {}).separator || '&',
        allowDots: (queryParams.options || {}).shouldAllowDots || false,
        arrayFormat: (queryParams.options || {}).arrayFormat || 'repeat',
        encodeValuesOnly: (queryParams.options || {}).shouldOnlyEncodeValues !== false
    }

    return options;
}

/**
 * Decompress/Decode gzip encoded JSON
 * Using Node.js built-in zlib module
 *
 * @param {Buffer} buffer
 * @param {string} charset? - optional; defaults to 'utf-8'
 * @return {Promise<string>}
 */
export async function decompressGzippedContent(buffer: Buffer, charset?: BufferEncoding): Promise<string> {
    return new Promise<string>(async (resolve, reject) => {
        zlib.gunzip(buffer, function (error, buffer) {
            if (error) {
                reject(error);
            } else {
                resolve(buffer.toString(charset || 'utf-8'));
            }
        });
    })
}

/**
 * Builds a RegExp to test urls against for deciding
 * wether to bypass proxy from an entry of the
 * environment variable setting NO_PROXY
 *
 * @param {string} bypass
 * @return {RegExp}
 */
export function buildProxyBypassRegexFromEnv(bypass : string) : RegExp {
    try {
        // We need to keep this around for back-compat purposes
        return new RegExp(bypass, 'i')    
    }
    catch(err) {
        if (err instanceof SyntaxError && (bypass || "").startsWith("*")) {            
            let wildcardEscaped = bypass.replace('*', '(.*)');
            return new RegExp(wildcardEscaped, 'i');
        }
        throw err;
    }
}

/**
 * Obtain Response's Content Charset.
 * Through inspecting `content-type` response header.
 * It Returns 'utf-8' if NO charset specified/matched.
 *
 * @param {IHttpClientResponse} response
 * @return {string} - Content Encoding Charset; Default=utf-8
 */
export function obtainContentCharset (response: IHttpClientResponse) : BufferEncoding {
  // Find the charset, if specified.
  // Search for the `charset=CHARSET` string, not including `;,\r\n`
  // Example: content-type: 'application/json;charset=utf-8'
  // |__ matches would be ['charset=utf-8', 'utf-8', index: 18, input: 'application/json; charset=utf-8']
  // |_____ matches[1] would have the charset :tada: , in our example it's utf-8
  // However, if the matches Array was empty or no charset found, 'utf-8' would be returned by default.
  const nodeSupportedEncodings: BufferEncoding[] = ['ascii', 'utf8', 'utf16le', 'ucs2', 'base64', 'binary', 'hex', 'latin1'];
  const contentType: string = response.message.headers['content-type'] || '';
  const matches: (RegExpMatchArray|null) = contentType.match(/charset=([^;,\r\n]+)/i);
  if (matches && matches[1]) {
    // charset names are case-insensitive and may be quoted
    let charset: string = matches[1].trim().replace(/^"|"$/g, '').toLowerCase();
    if (charset === 'utf-16le') {
      charset = 'utf16le';
    } else if (charset === 'iso-8859-1') {
      charset = 'latin1';
    } else if (charset === 'us-ascii') {
      charset = 'ascii';
    }

    if (nodeSupportedEncodings.indexOf(charset as BufferEncoding) != -1) {
      return charset as BufferEncoding;
    }
  }

  return 'utf-8';
}
