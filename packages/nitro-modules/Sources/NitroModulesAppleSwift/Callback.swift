//
//  Callback.swift
//  NitroModules
//
//  Created by Marc Rousavy on 20.09.26.
//

import NitroModulesCxx

public protocol Callback<Arguments, Return>: ~Copyable, ~Escapable {
  associatedtype Arguments
  associatedtype Return

  func callAsFunction(_ arguments: Arguments) -> Return
}

public extension Callback where Self: ~Copyable, Self: ~Escapable {
  func callAsFunction<each A>(_ args: repeat each A) -> Return
    where Arguments == (repeat each A)
  {
    callAsFunction((repeat each args))
  }
}
