import type { OpenAPIObject } from '@nestjs/swagger';

// Explicit contract for Zod-validated routes; update alongside controller changes.
export const openapi: OpenAPIObject = {
  "openapi": "3.0.3",
  "info": {
    "title": "Relaybase API",
    "version": "0.1.0",
    "description": "Gno event delivery infrastructure. Wallet authentication and project-scoped machine reads. Live delivery requires a deployed registry."
  },
  "servers": [
    {
      "url": "/api/v1"
    }
  ],
  "paths": {
    "/health": {
      "get": {
        "tags": [
          "Health"
        ],
        "summary": "Check process liveness",
        "security": [],
        "responses": {
          "200": {
            "description": "Successful response",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "additionalProperties": true
                }
              }
            }
          },
          "400": {
            "description": "Invalid input"
          },
          "404": {
            "description": "Resource not found"
          },
          "409": {
            "description": "Configuration conflict"
          },
          "429": {
            "description": "Rate limit exceeded"
          },
          "503": {
            "description": "Dependency unavailable"
          }
        }
      }
    },
    "/health/ready": {
      "get": {
        "tags": [
          "Health"
        ],
        "summary": "Check database readiness",
        "security": [],
        "responses": {
          "200": {
            "description": "Successful response",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "additionalProperties": true
                }
              }
            }
          },
          "400": {
            "description": "Invalid input"
          },
          "404": {
            "description": "Resource not found"
          },
          "409": {
            "description": "Configuration conflict"
          },
          "429": {
            "description": "Rate limit exceeded"
          },
          "503": {
            "description": "Dependency unavailable"
          }
        }
      }
    },
    "/auth/challenge": {
      "post": {
        "tags": [
          "Auth"
        ],
        "summary": "Create a wallet signing challenge",
        "security": [],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "address": {
                    "type": "string"
                  }
                },
                "required": [
                  "address"
                ]
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "Successful response",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "challengeId": {
                      "type": "string",
                      "format": "uuid"
                    },
                    "chainId": {
                      "type": "string"
                    },
                    "message": {
                      "type": "string"
                    },
                    "expiresAt": {
                      "type": "string",
                      "format": "date-time"
                    }
                  },
                  "required": [
                    "challengeId",
                    "chainId",
                    "message",
                    "expiresAt"
                  ]
                }
              }
            }
          },
          "400": {
            "description": "Invalid input"
          },
          "404": {
            "description": "Resource not found"
          },
          "409": {
            "description": "Configuration conflict"
          },
          "429": {
            "description": "Rate limit exceeded"
          },
          "503": {
            "description": "Dependency unavailable"
          }
        }
      }
    },
    "/auth/verify": {
      "post": {
        "tags": [
          "Auth"
        ],
        "summary": "Verify the Adena signature",
        "security": [],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "challengeId": {
                    "type": "string",
                    "format": "uuid"
                  },
                  "publicKey": {
                    "type": "string"
                  },
                  "signature": {
                    "type": "string"
                  }
                },
                "required": [
                  "challengeId",
                  "publicKey",
                  "signature"
                ]
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Successful response",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "accessToken": {
                      "type": "string"
                    },
                    "tokenType": {
                      "type": "string"
                    },
                    "expiresAt": {
                      "type": "string",
                      "format": "date-time"
                    },
                    "address": {
                      "type": "string"
                    },
                    "chainId": {
                      "type": "string"
                    }
                  },
                  "required": [
                    "accessToken",
                    "tokenType",
                    "expiresAt",
                    "address",
                    "chainId"
                  ]
                }
              }
            }
          },
          "400": {
            "description": "Invalid input"
          },
          "404": {
            "description": "Resource not found"
          },
          "409": {
            "description": "Configuration conflict"
          },
          "429": {
            "description": "Rate limit exceeded"
          },
          "503": {
            "description": "Dependency unavailable"
          }
        }
      }
    },
    "/auth/me": {
      "get": {
        "tags": [
          "Auth"
        ],
        "summary": "Read session identity",
        "security": [
          {
            "wallet": []
          }
        ],
        "responses": {
          "200": {
            "description": "Successful response",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "address": {
                      "type": "string"
                    },
                    "chainId": {
                      "type": "string"
                    }
                  },
                  "required": [
                    "address",
                    "chainId"
                  ]
                }
              }
            }
          },
          "400": {
            "description": "Invalid input"
          },
          "401": {
            "description": "Invalid or missing credentials"
          },
          "404": {
            "description": "Resource not found"
          },
          "409": {
            "description": "Configuration conflict"
          },
          "429": {
            "description": "Rate limit exceeded"
          },
          "503": {
            "description": "Dependency unavailable"
          }
        }
      }
    },
    "/auth/logout": {
      "post": {
        "tags": [
          "Auth"
        ],
        "summary": "Revoke wallet session",
        "security": [
          {
            "wallet": []
          }
        ],
        "responses": {
          "204": {
            "description": "No content"
          },
          "400": {
            "description": "Invalid input"
          },
          "401": {
            "description": "Invalid or missing credentials"
          },
          "404": {
            "description": "Resource not found"
          },
          "409": {
            "description": "Configuration conflict"
          },
          "429": {
            "description": "Rate limit exceeded"
          },
          "503": {
            "description": "Dependency unavailable"
          }
        }
      }
    },
    "/projects": {
      "get": {
        "tags": [
          "Projects"
        ],
        "summary": "List owned projects",
        "security": [
          {
            "wallet": []
          }
        ],
        "parameters": [
          {
            "name": "limit",
            "in": "query",
            "required": false,
            "schema": {
              "type": "integer",
              "minimum": 1,
              "maximum": 100,
              "default": 25
            }
          },
          {
            "name": "cursor",
            "in": "query",
            "required": false,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Successful response",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "items": {
                      "type": "array",
                      "items": {
                        "$ref": "#/components/schemas/Project"
                      }
                    },
                    "nextCursor": {
                      "type": "string",
                      "format": "uuid",
                      "nullable": true
                    }
                  },
                  "required": [
                    "items",
                    "nextCursor"
                  ]
                }
              }
            }
          },
          "400": {
            "description": "Invalid input"
          },
          "401": {
            "description": "Invalid or missing credentials"
          },
          "404": {
            "description": "Resource not found"
          },
          "409": {
            "description": "Configuration conflict"
          },
          "429": {
            "description": "Rate limit exceeded"
          },
          "503": {
            "description": "Dependency unavailable"
          }
        }
      }
    },
    "/projects/{projectId}": {
      "get": {
        "tags": [
          "Projects"
        ],
        "summary": "Read project",
        "security": [
          {
            "wallet": []
          }
        ],
        "parameters": [
          {
            "name": "projectId",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Successful response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Project"
                }
              }
            }
          },
          "400": {
            "description": "Invalid input"
          },
          "401": {
            "description": "Invalid or missing credentials"
          },
          "404": {
            "description": "Resource not found"
          },
          "409": {
            "description": "Configuration conflict"
          },
          "429": {
            "description": "Rate limit exceeded"
          },
          "503": {
            "description": "Dependency unavailable"
          }
        }
      }
    },
    "/projects/{projectId}/monitors": {
      "get": {
        "tags": [
          "Monitors"
        ],
        "summary": "List monitors",
        "security": [
          {
            "wallet": []
          }
        ],
        "parameters": [
          {
            "name": "projectId",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          },
          {
            "name": "limit",
            "in": "query",
            "required": false,
            "schema": {
              "type": "integer",
              "minimum": 1,
              "maximum": 100,
              "default": 25
            }
          },
          {
            "name": "cursor",
            "in": "query",
            "required": false,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Successful response",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "items": {
                      "type": "array",
                      "items": {
                        "$ref": "#/components/schemas/Monitor"
                      }
                    },
                    "nextCursor": {
                      "type": "string",
                      "format": "uuid",
                      "nullable": true
                    }
                  },
                  "required": [
                    "items",
                    "nextCursor"
                  ]
                }
              }
            }
          },
          "400": {
            "description": "Invalid input"
          },
          "401": {
            "description": "Invalid or missing credentials"
          },
          "404": {
            "description": "Resource not found"
          },
          "409": {
            "description": "Configuration conflict"
          },
          "429": {
            "description": "Rate limit exceeded"
          },
          "503": {
            "description": "Dependency unavailable"
          }
        }
      }
    },
    "/projects/{projectId}/monitors/{monitorId}": {
      "get": {
        "tags": [
          "Monitors"
        ],
        "summary": "Read monitor",
        "security": [
          {
            "wallet": []
          }
        ],
        "parameters": [
          {
            "name": "projectId",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          },
          {
            "name": "monitorId",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Successful response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Monitor"
                }
              }
            }
          },
          "400": {
            "description": "Invalid input"
          },
          "401": {
            "description": "Invalid or missing credentials"
          },
          "404": {
            "description": "Resource not found"
          },
          "409": {
            "description": "Configuration conflict"
          },
          "429": {
            "description": "Rate limit exceeded"
          },
          "503": {
            "description": "Dependency unavailable"
          }
        }
      }
    },
    "/projects/{projectId}/monitors/{monitorId}/webhook": {
      "get": {
        "tags": [
          "Webhooks"
        ],
        "summary": "Read safe endpoint metadata",
        "security": [
          {
            "wallet": []
          }
        ],
        "parameters": [
          {
            "name": "projectId",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          },
          {
            "name": "monitorId",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Successful response",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "additionalProperties": true
                }
              }
            }
          },
          "400": {
            "description": "Invalid input"
          },
          "401": {
            "description": "Invalid or missing credentials"
          },
          "404": {
            "description": "Resource not found"
          },
          "409": {
            "description": "Configuration conflict"
          },
          "429": {
            "description": "Rate limit exceeded"
          },
          "503": {
            "description": "Dependency unavailable"
          }
        }
      },
      "put": {
        "tags": [
          "Webhooks"
        ],
        "summary": "Configure endpoint and rotate signing secret",
        "security": [
          {
            "wallet": []
          }
        ],
        "parameters": [
          {
            "name": "projectId",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          },
          {
            "name": "monitorId",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "url": {
                    "type": "string",
                    "format": "uri"
                  }
                },
                "required": [
                  "url"
                ]
              }
            }
          }
        },
        "responses": {
          "200": {
            "description": "Successful response",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "endpoint": {
                      "$ref": "#/components/schemas/Endpoint"
                    },
                    "signingSecret": {
                      "type": "string"
                    }
                  },
                  "required": [
                    "endpoint",
                    "signingSecret"
                  ]
                }
              }
            }
          },
          "400": {
            "description": "Invalid input"
          },
          "401": {
            "description": "Invalid or missing credentials"
          },
          "404": {
            "description": "Resource not found"
          },
          "409": {
            "description": "Configuration conflict"
          },
          "429": {
            "description": "Rate limit exceeded"
          },
          "503": {
            "description": "Dependency unavailable"
          }
        }
      },
      "delete": {
        "tags": [
          "Webhooks"
        ],
        "summary": "Disable endpoint",
        "security": [
          {
            "wallet": []
          }
        ],
        "parameters": [
          {
            "name": "projectId",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          },
          {
            "name": "monitorId",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Successful response",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "additionalProperties": true
                }
              }
            }
          },
          "400": {
            "description": "Invalid input"
          },
          "401": {
            "description": "Invalid or missing credentials"
          },
          "404": {
            "description": "Resource not found"
          },
          "409": {
            "description": "Configuration conflict"
          },
          "429": {
            "description": "Rate limit exceeded"
          },
          "503": {
            "description": "Dependency unavailable"
          }
        }
      }
    },
    "/events": {
      "get": {
        "tags": [
          "Events"
        ],
        "summary": "List matched events",
        "security": [
          {
            "wallet": []
          }
        ],
        "parameters": [
          {
            "name": "limit",
            "in": "query",
            "required": false,
            "schema": {
              "type": "integer",
              "minimum": 1,
              "maximum": 100,
              "default": 25
            }
          },
          {
            "name": "cursor",
            "in": "query",
            "required": false,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          },
          {
            "name": "projectId",
            "in": "query",
            "required": false,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Successful response",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "items": {
                      "type": "array",
                      "items": {
                        "$ref": "#/components/schemas/Event"
                      }
                    },
                    "nextCursor": {
                      "type": "string",
                      "format": "uuid",
                      "nullable": true
                    }
                  },
                  "required": [
                    "items",
                    "nextCursor"
                  ]
                }
              }
            }
          },
          "400": {
            "description": "Invalid input"
          },
          "401": {
            "description": "Invalid or missing credentials"
          },
          "404": {
            "description": "Resource not found"
          },
          "409": {
            "description": "Configuration conflict"
          },
          "429": {
            "description": "Rate limit exceeded"
          },
          "503": {
            "description": "Dependency unavailable"
          }
        }
      }
    },
    "/deliveries": {
      "get": {
        "tags": [
          "Deliveries"
        ],
        "summary": "List delivery history",
        "security": [
          {
            "wallet": []
          }
        ],
        "parameters": [
          {
            "name": "limit",
            "in": "query",
            "required": false,
            "schema": {
              "type": "integer",
              "minimum": 1,
              "maximum": 100,
              "default": 25
            }
          },
          {
            "name": "cursor",
            "in": "query",
            "required": false,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          },
          {
            "name": "projectId",
            "in": "query",
            "required": false,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          },
          {
            "name": "status",
            "in": "query",
            "required": false,
            "schema": {
              "type": "string",
              "enum": [
                "PENDING",
                "PROCESSING",
                "RETRYING",
                "SUCCEEDED",
                "FAILED",
                "CANCELED"
              ]
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Successful response",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "items": {
                      "type": "array",
                      "items": {
                        "$ref": "#/components/schemas/Delivery"
                      }
                    },
                    "nextCursor": {
                      "type": "string",
                      "format": "uuid",
                      "nullable": true
                    }
                  },
                  "required": [
                    "items",
                    "nextCursor"
                  ]
                }
              }
            }
          },
          "400": {
            "description": "Invalid input"
          },
          "401": {
            "description": "Invalid or missing credentials"
          },
          "404": {
            "description": "Resource not found"
          },
          "409": {
            "description": "Configuration conflict"
          },
          "429": {
            "description": "Rate limit exceeded"
          },
          "503": {
            "description": "Dependency unavailable"
          }
        }
      }
    },
    "/deliveries/{id}": {
      "get": {
        "tags": [
          "Deliveries"
        ],
        "summary": "Read delivery and attempts",
        "security": [
          {
            "wallet": []
          }
        ],
        "parameters": [
          {
            "name": "id",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Successful response",
            "content": {
              "application/json": {
                "schema": {
                  "$ref": "#/components/schemas/Delivery"
                }
              }
            }
          },
          "400": {
            "description": "Invalid input"
          },
          "401": {
            "description": "Invalid or missing credentials"
          },
          "404": {
            "description": "Resource not found"
          },
          "409": {
            "description": "Configuration conflict"
          },
          "429": {
            "description": "Rate limit exceeded"
          },
          "503": {
            "description": "Dependency unavailable"
          }
        }
      }
    },
    "/deliveries/{id}/replay": {
      "post": {
        "tags": [
          "Deliveries"
        ],
        "summary": "Queue manual replay",
        "security": [
          {
            "wallet": []
          }
        ],
        "parameters": [
          {
            "name": "id",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          },
          {
            "name": "Idempotency-Key",
            "in": "header",
            "required": true,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          }
        ],
        "responses": {
          "202": {
            "description": "Queued",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "id": {
                      "type": "string",
                      "format": "uuid"
                    },
                    "replayOfId": {
                      "type": "string",
                      "format": "uuid"
                    },
                    "status": {
                      "type": "string",
                      "enum": [
                        "PENDING",
                        "PROCESSING",
                        "RETRYING",
                        "SUCCEEDED",
                        "FAILED",
                        "CANCELED"
                      ]
                    },
                    "createdAt": {
                      "type": "string",
                      "format": "date-time"
                    }
                  },
                  "required": [
                    "id",
                    "replayOfId",
                    "status",
                    "createdAt"
                  ]
                }
              }
            }
          },
          "400": {
            "description": "Invalid input"
          },
          "401": {
            "description": "Invalid or missing credentials"
          },
          "404": {
            "description": "Resource not found"
          },
          "409": {
            "description": "Configuration conflict"
          },
          "429": {
            "description": "Rate limit exceeded"
          },
          "503": {
            "description": "Dependency unavailable"
          }
        }
      }
    },
    "/analytics": {
      "get": {
        "tags": [
          "Analytics"
        ],
        "summary": "Read dashboard statistics",
        "security": [
          {
            "wallet": []
          }
        ],
        "parameters": [
          {
            "name": "days",
            "in": "query",
            "required": false,
            "schema": {
              "type": "integer",
              "minimum": 1,
              "maximum": 30,
              "default": 7
            }
          },
          {
            "name": "projectId",
            "in": "query",
            "required": false,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Successful response",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "additionalProperties": true
                }
              }
            }
          },
          "400": {
            "description": "Invalid input"
          },
          "401": {
            "description": "Invalid or missing credentials"
          },
          "404": {
            "description": "Resource not found"
          },
          "409": {
            "description": "Configuration conflict"
          },
          "429": {
            "description": "Rate limit exceeded"
          },
          "503": {
            "description": "Dependency unavailable"
          }
        }
      }
    },
    "/projects/{projectId}/api-keys": {
      "post": {
        "tags": [
          "API keys"
        ],
        "summary": "Create a read-only project token",
        "security": [
          {
            "wallet": []
          }
        ],
        "parameters": [
          {
            "name": "projectId",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          }
        ],
        "requestBody": {
          "required": true,
          "content": {
            "application/json": {
              "schema": {
                "type": "object",
                "properties": {
                  "name": {
                    "type": "string",
                    "maxLength": 80
                  },
                  "expiresInDays": {
                    "type": "integer",
                    "minimum": 1,
                    "maximum": 90,
                    "default": 30
                  }
                },
                "required": [
                  "name"
                ]
              }
            }
          }
        },
        "responses": {
          "201": {
            "description": "Successful response",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "key": {
                      "$ref": "#/components/schemas/ApiKey"
                    },
                    "token": {
                      "type": "string"
                    }
                  },
                  "required": [
                    "key",
                    "token"
                  ]
                }
              }
            }
          },
          "400": {
            "description": "Invalid input"
          },
          "401": {
            "description": "Invalid or missing credentials"
          },
          "404": {
            "description": "Resource not found"
          },
          "409": {
            "description": "Configuration conflict"
          },
          "429": {
            "description": "Rate limit exceeded"
          },
          "503": {
            "description": "Dependency unavailable"
          }
        }
      },
      "get": {
        "tags": [
          "API keys"
        ],
        "summary": "List key metadata",
        "security": [
          {
            "wallet": []
          }
        ],
        "parameters": [
          {
            "name": "projectId",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          },
          {
            "name": "limit",
            "in": "query",
            "required": false,
            "schema": {
              "type": "integer",
              "minimum": 1,
              "maximum": 100,
              "default": 25
            }
          },
          {
            "name": "cursor",
            "in": "query",
            "required": false,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Successful response",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "items": {
                      "type": "array",
                      "items": {
                        "$ref": "#/components/schemas/ApiKey"
                      }
                    },
                    "nextCursor": {
                      "type": "string",
                      "format": "uuid",
                      "nullable": true
                    }
                  },
                  "required": [
                    "items",
                    "nextCursor"
                  ]
                }
              }
            }
          },
          "400": {
            "description": "Invalid input"
          },
          "401": {
            "description": "Invalid or missing credentials"
          },
          "404": {
            "description": "Resource not found"
          },
          "409": {
            "description": "Configuration conflict"
          },
          "429": {
            "description": "Rate limit exceeded"
          },
          "503": {
            "description": "Dependency unavailable"
          }
        }
      }
    },
    "/projects/{projectId}/api-keys/{id}": {
      "delete": {
        "tags": [
          "API keys"
        ],
        "summary": "Revoke key",
        "security": [
          {
            "wallet": []
          }
        ],
        "parameters": [
          {
            "name": "projectId",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          },
          {
            "name": "id",
            "in": "path",
            "required": true,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          }
        ],
        "responses": {
          "204": {
            "description": "No content"
          },
          "400": {
            "description": "Invalid input"
          },
          "401": {
            "description": "Invalid or missing credentials"
          },
          "404": {
            "description": "Resource not found"
          },
          "409": {
            "description": "Configuration conflict"
          },
          "429": {
            "description": "Rate limit exceeded"
          },
          "503": {
            "description": "Dependency unavailable"
          }
        }
      }
    },
    "/machine/events": {
      "get": {
        "tags": [
          "Machine"
        ],
        "summary": "Read events for the token project",
        "security": [
          {
            "apiKey": []
          }
        ],
        "parameters": [
          {
            "name": "limit",
            "in": "query",
            "required": false,
            "schema": {
              "type": "integer",
              "minimum": 1,
              "maximum": 100,
              "default": 25
            }
          },
          {
            "name": "cursor",
            "in": "query",
            "required": false,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Successful response",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "items": {
                      "type": "array",
                      "items": {
                        "$ref": "#/components/schemas/Event"
                      }
                    },
                    "nextCursor": {
                      "type": "string",
                      "format": "uuid",
                      "nullable": true
                    }
                  },
                  "required": [
                    "items",
                    "nextCursor"
                  ]
                }
              }
            }
          },
          "400": {
            "description": "Invalid input"
          },
          "401": {
            "description": "Invalid or missing credentials"
          },
          "404": {
            "description": "Resource not found"
          },
          "409": {
            "description": "Configuration conflict"
          },
          "429": {
            "description": "Rate limit exceeded"
          },
          "503": {
            "description": "Dependency unavailable"
          }
        }
      }
    },
    "/machine/deliveries": {
      "get": {
        "tags": [
          "Machine"
        ],
        "summary": "Read delivery history for the token project",
        "security": [
          {
            "apiKey": []
          }
        ],
        "parameters": [
          {
            "name": "limit",
            "in": "query",
            "required": false,
            "schema": {
              "type": "integer",
              "minimum": 1,
              "maximum": 100,
              "default": 25
            }
          },
          {
            "name": "cursor",
            "in": "query",
            "required": false,
            "schema": {
              "type": "string",
              "format": "uuid"
            }
          },
          {
            "name": "status",
            "in": "query",
            "required": false,
            "schema": {
              "type": "string",
              "enum": [
                "PENDING",
                "PROCESSING",
                "RETRYING",
                "SUCCEEDED",
                "FAILED",
                "CANCELED"
              ]
            }
          }
        ],
        "responses": {
          "200": {
            "description": "Successful response",
            "content": {
              "application/json": {
                "schema": {
                  "type": "object",
                  "properties": {
                    "items": {
                      "type": "array",
                      "items": {
                        "$ref": "#/components/schemas/Delivery"
                      }
                    },
                    "nextCursor": {
                      "type": "string",
                      "format": "uuid",
                      "nullable": true
                    }
                  },
                  "required": [
                    "items",
                    "nextCursor"
                  ]
                }
              }
            }
          },
          "400": {
            "description": "Invalid input"
          },
          "401": {
            "description": "Invalid or missing credentials"
          },
          "404": {
            "description": "Resource not found"
          },
          "409": {
            "description": "Configuration conflict"
          },
          "429": {
            "description": "Rate limit exceeded"
          },
          "503": {
            "description": "Dependency unavailable"
          }
        }
      }
    }
  },
  "components": {
    "securitySchemes": {
      "wallet": {
        "type": "http",
        "scheme": "bearer"
      },
      "apiKey": {
        "type": "apiKey",
        "in": "header",
        "name": "X-API-Key"
      }
    },
    "schemas": {
      "Project": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string",
            "format": "uuid"
          },
          "chainId": {
            "type": "string"
          },
          "registryPath": {
            "type": "string"
          },
          "onchainId": {
            "type": "string"
          },
          "ownerAddress": {
            "type": "string"
          },
          "name": {
            "type": "string"
          },
          "active": {
            "type": "boolean"
          },
          "createdAt": {
            "type": "string",
            "format": "date-time"
          },
          "updatedAt": {
            "type": "string",
            "format": "date-time"
          },
          "_count": {
            "type": "object",
            "additionalProperties": true
          }
        },
        "required": [
          "id",
          "chainId",
          "registryPath",
          "onchainId",
          "ownerAddress",
          "name",
          "active",
          "createdAt",
          "updatedAt",
          "_count"
        ]
      },
      "Monitor": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string",
            "format": "uuid"
          },
          "projectId": {
            "type": "string",
            "format": "uuid"
          },
          "onchainId": {
            "type": "string"
          },
          "realmPath": {
            "type": "string"
          },
          "eventType": {
            "type": "string"
          },
          "version": {
            "type": "integer"
          },
          "status": {
            "type": "string",
            "enum": [
              "ACTIVE",
              "PAUSED",
              "DELETED"
            ]
          },
          "createdAt": {
            "type": "string",
            "format": "date-time"
          },
          "updatedAt": {
            "type": "string",
            "format": "date-time"
          }
        },
        "required": [
          "id",
          "projectId",
          "onchainId",
          "realmPath",
          "eventType",
          "version",
          "status",
          "createdAt",
          "updatedAt"
        ]
      },
      "Endpoint": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string",
            "format": "uuid"
          },
          "monitorId": {
            "type": "string",
            "format": "uuid"
          },
          "enabled": {
            "type": "boolean"
          },
          "createdAt": {
            "type": "string",
            "format": "date-time"
          },
          "updatedAt": {
            "type": "string",
            "format": "date-time"
          }
        },
        "required": [
          "id",
          "monitorId",
          "enabled",
          "createdAt",
          "updatedAt"
        ]
      },
      "Event": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string",
            "format": "uuid"
          },
          "chainId": {
            "type": "string"
          },
          "txHash": {
            "type": "string"
          },
          "eventIndex": {
            "type": "integer"
          },
          "blockHeight": {
            "type": "string"
          },
          "realmPath": {
            "type": "string"
          },
          "eventType": {
            "type": "string"
          },
          "attributes": {},
          "observedAt": {
            "type": "string",
            "format": "date-time"
          }
        },
        "required": [
          "id",
          "chainId",
          "txHash",
          "eventIndex",
          "blockHeight",
          "realmPath",
          "eventType",
          "attributes",
          "observedAt"
        ]
      },
      "Delivery": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string",
            "format": "uuid"
          },
          "eventId": {
            "type": "string",
            "format": "uuid"
          },
          "endpointId": {
            "type": "string",
            "format": "uuid"
          },
          "monitorVersion": {
            "type": "integer"
          },
          "replayOfId": {
            "type": "string",
            "format": "uuid",
            "nullable": true
          },
          "status": {
            "type": "string",
            "enum": [
              "PENDING",
              "PROCESSING",
              "RETRYING",
              "SUCCEEDED",
              "FAILED",
              "CANCELED"
            ]
          },
          "attemptCount": {
            "type": "integer"
          },
          "nextAttemptAt": {
            "type": "string",
            "format": "date-time"
          },
          "completedAt": {
            "type": "string",
            "format": "date-time",
            "nullable": true
          },
          "createdAt": {
            "type": "string",
            "format": "date-time"
          },
          "updatedAt": {
            "type": "string",
            "format": "date-time"
          },
          "endpoint": {
            "type": "object",
            "additionalProperties": true
          },
          "event": {
            "$ref": "#/components/schemas/Event"
          },
          "attempts": {
            "type": "array",
            "items": {
              "type": "object",
              "additionalProperties": true
            }
          }
        },
        "required": [
          "id",
          "eventId",
          "endpointId",
          "status",
          "event"
        ]
      },
      "ApiKey": {
        "type": "object",
        "properties": {
          "id": {
            "type": "string",
            "format": "uuid"
          },
          "projectId": {
            "type": "string",
            "format": "uuid"
          },
          "name": {
            "type": "string"
          },
          "prefix": {
            "type": "string"
          },
          "expiresAt": {
            "type": "string",
            "format": "date-time"
          },
          "revokedAt": {
            "type": "string",
            "format": "date-time",
            "nullable": true
          },
          "createdAt": {
            "type": "string",
            "format": "date-time"
          }
        },
        "required": [
          "id",
          "projectId",
          "name",
          "prefix",
          "expiresAt",
          "revokedAt",
          "createdAt"
        ]
      }
    }
  }
};
